<?php

namespace App\Http\Controllers\Api\v1;

use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaskRequest;
use App\Http\Resources\ProjectTaskResource;
use App\Models\Module;
use App\Models\Task;
use App\Services\ExternalIntegrationService;
use App\Services\F2EmployeeServiceClient;
use App\Services\TaskStateMachineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TaskController extends Controller
{
    public function __construct(
        protected TaskStateMachineService $stateMachine,
        protected ExternalIntegrationService $integrationService,
        protected ?F2EmployeeServiceClient $f2Client = null
    ) {
        $this->f2Client ??= app(F2EmployeeServiceClient::class);
    }

    /**
     * Get tasks with optional filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Task::with(['module', 'feature', 'approvals', 'reviewLogs', 'pmChecklists']);

        if ($request->filled('module_id')) {
            $query->where('module_id', $request->input('module_id'));
        }

        if ($request->filled('feature_id')) {
            $query->where('feature_id', $request->input('feature_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $tasks = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'status' => 'success',
            'data' => $tasks,
        ]);
    }

    /**
     * API-K04-02: Get project tasks in canonical camelCase v1.5 format (for D-4 / downstream).
     */
    public function projectTasks(Request $request, string $projectId): JsonResponse
    {
        $query = Task::with(['module', 'feature', 'approvals'])
            ->whereHas('module', fn ($q) => $q->where('project_id', $projectId));

        if ($request->filled('status')) {
            $query->where('status', strtoupper((string) $request->input('status')));
        }

        $taskType = $request->input('taskType') ?? $request->input('task_type');
        if (!empty($taskType)) {
            $query->where('task_type', strtoupper((string) $taskType));
        }

        $moduleId = $request->input('moduleId') ?? $request->input('module_id');
        if (!empty($moduleId)) {
            $query->where('module_id', $moduleId);
        }

        $page = max(1, (int) $request->input('page', 1));
        $limit = min(100, max(1, (int) $request->input('limit', 50)));

        $total = (clone $query)->count();
        $tasks = $query->orderBy('created_at', 'desc')
            ->skip(($page - 1) * $limit)
            ->take($limit)
            ->get();

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar tugas proyek berhasil diambil.',
            'data' => ProjectTaskResource::collection($tasks)->resolve(),
            'meta' => [
                'projectId' => $projectId,
                'total' => $total,
                'page' => $page,
                'limit' => $limit,
            ],
        ]);
    }

    /**
     * Get hierarchical structure: Modules -> Features (nullable) -> Tasks.
     */
    public function hierarchy(Request $request): JsonResponse
    {
        $projectId = $request->input('project_id', '01924b1e-7f32-7a81-9b12-45e8a1234567');

        $modules = Module::with([
            'features.tasks.approvals',
            'features.tasks.pmChecklists',
            'tasks' => function ($query) {
                $query->whereNull('feature_id')->with(['approvals', 'pmChecklists']);
            },
        ])
        ->where('project_id', $projectId)
        ->get();

        return response()->json([
            'status' => 'success',
            'data' => $modules,
        ]);
    }

    /**
     * Store a new task in TODO status (releaseState DRAFT) and initialize dual approvals + PM checklists.
     * Guarded: Role TL/PM only, and project must be REGISTERED in D-1.
     */
    public function store(StoreTaskRequest $request): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        // Role Guard: Only TL or PM can create new tasks
        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang membuat tugas baru.',
            ], 403);
        }

        $data = $request->validated();

        // Project Guard: Module's project must be REGISTERED in D-1 (fail-closed 503 if upstream unreachable)
        $module = Module::findOrFail($data['module_id']);
        $guard = $this->integrationService->guardD1ProjectStatus($module->project_id, $request->bearerToken());
        if (!$guard['allowed']) {
            return response()->json([
                'status' => 'error',
                'code' => $guard['code'] ?? 'PROJECT_NOT_REGISTERED',
                'message' => $guard['message'],
            ], $guard['httpStatus'] ?? 422);
        }

        $data['status'] = TaskStatus::TODO;
        $data['task_type'] = $data['task_type'] ?? TaskType::DEVELOPMENT->value;
        $data['created_by'] = $authUser['id'] ?? null;

        $task = DB::transaction(function () use ($data) {
            $created = Task::create($data);

            // Initiate Dual-Approval gatekeeping and 3 PM checklist items atomically
            $this->stateMachine->initiateApprovals($created);

            return $created;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Tugas berhasil dibuat dengan status TODO (fase DRAFT) dan menunggu Dual-Approval.',
            'data' => $task->load(['approvals', 'pmChecklists', 'module', 'feature']),
        ], 201);
    }

    /**
     * Get task details.
     */
    public function show(string $id): JsonResponse
    {
        $task = Task::with(['module', 'feature', 'approvals', 'reviewLogs', 'pmChecklists', 'dependencies.prerequisiteTask'])->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $task,
        ]);
    }

    /**
     * Update task status (4-column Agile Kanban move: TODO, IN_PROGRESS, IN_REVIEW, DONE).
     * Guarded: Terminal DONE/CANCELLED immutability, role-based transitions.
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $request->validate([
            'status' => ['required', 'string', 'in:TODO,IN_PROGRESS,IN_REVIEW,DONE'],
            'assignee_id' => ['nullable', 'string'],
            'assignee_name' => ['nullable', 'string'],
            'confirm_warnings' => ['sometimes', 'boolean'],
        ]);

        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        $task = Task::with('approvals')->findOrFail($id);

        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas yang telah berstatus DONE bersifat final dan tidak dapat diubah kembali ke fase lain.',
            ], 422);
        }

        $targetStatus = TaskStatus::from($request->input('status'));

        // Role Guard: Assignee / Developer restrictions
        if (in_array($userRole, ['ASSIGNEE', 'DEVELOPER'], true)) {
            if ($targetStatus === TaskStatus::DONE) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Hanya peran Technical Lead yang berwenang mengesahkan tugas menjadi DONE melalui otorisasi sign-off.',
                ], 403);
            }

            if ($task->status === TaskStatus::IN_REVIEW) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Akses ditolak. Pelaksana tidak berwenang mengubah status tugas yang sedang dalam tahap IN_REVIEW.',
                ], 403);
            }

            $allowedDevTransitions = [
                TaskStatus::TODO->value => [TaskStatus::IN_PROGRESS->value],
                TaskStatus::IN_PROGRESS->value => [TaskStatus::IN_REVIEW->value],
            ];

            $currStatusVal = $task->status->value;
            if (!isset($allowedDevTransitions[$currStatusVal]) || !in_array($targetStatus->value, $allowedDevTransitions[$currStatusVal], true)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Pelaksana hanya berwenang memindahkan tugas dari TODO ke IN_PROGRESS atau mengajukan IN_PROGRESS ke IN_REVIEW.',
                ], 403);
            }
        } elseif ($userRole === 'TESTER') {
            return response()->json([
                'status' => 'error',
                'message' => 'Peran Tester tidak berwenang memindahkan kolom tugas secara manual. Gunakan endpoint review/testing.',
            ], 403);
        }

        $updatedTask = $this->stateMachine->transitionStatus(
            $task,
            $targetStatus,
            $request->input('assignee_id'),
            $request->input('assignee_name'),
            $request->boolean('confirm_warnings', false),
            $authUser['id'] ?? null,
            $authUser['name'] ?? null
        );

        return response()->json([
            'status' => 'success',
            'message' => "Status tugas berhasil diperbarui ke {$targetStatus->value}.",
            'data' => $updatedTask->load(['approvals', 'reviewLogs', 'pmChecklists']),
        ]);
    }

    /**
     * Assign PIC, reviewer, and/or tester to task (per-task assignments recorded in E-4).
     * Guarded: Role & task lifecycle status guards (must be released from DRAFT).
     */
    public function assign(Request $request, string $id): JsonResponse
    {
        $request->validate([
            'assignee_id' => ['nullable', 'string', 'required_without_all:reviewer_id,tester_id'],
            'assignee_name' => ['nullable', 'string'],
            'reviewer_id' => ['nullable', 'string'],
            'reviewer_name' => ['nullable', 'string', 'required_with:reviewer_id'],
            'tester_id' => ['nullable', 'string'],
            'tester_name' => ['nullable', 'string', 'required_with:tester_id'],
        ]);

        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        $task = Task::with('approvals')->findOrFail($id);

        if ($task->status === TaskStatus::TODO && !$task->isReleased()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas masih berada pada fase DRAFT dan belum dapat ditugaskan sebelum disetujui rilis (Dual-Approval) oleh TL dan PM.',
            ], 422);
        }

        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas yang telah berstatus DONE tidak dapat diubah pelaksananya (PIC).',
            ], 422);
        }

        if (in_array($userRole, ['ASSIGNEE', 'DEVELOPER'], true)) {
            if ($request->filled('reviewer_id') || $request->filled('tester_id')) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Pelaksana tidak berwenang menetapkan reviewer atau tester tugas.',
                ], 403);
            }
            if ($request->input('assignee_id') !== ($authUser['id'] ?? '')) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Pelaksana hanya berwenang menugaskan diri sendiri ke tugas.',
                ], 403);
            }
        } elseif (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Peran ini tidak berwenang menugaskan pelaksana pada tugas.',
            ], 403);
        }

        $updates = [];
        foreach (['assignee_id', 'assignee_name', 'reviewer_id', 'reviewer_name', 'tester_id', 'tester_name'] as $field) {
            if ($request->filled($field)) {
                $updates[$field] = $request->input($field);
            }
        }

        // Resolve assignee_name from Modul SDM F-2 when assignee_id is provided without name
        if ($request->filled('assignee_id') && !$request->filled('assignee_name')) {
            $employeeResult = $this->f2Client->findEmployee(
                (string) $request->input('assignee_id'),
                $request->bearerToken()
            );

            if (!$employeeResult['success']) {
                $httpCode = ($employeeResult['status'] ?? 503) >= 500 ? 503 : 422;
                return response()->json([
                    'status' => 'error',
                    'code' => $httpCode === 503 ? 'UPSTREAM_UNAVAILABLE' : 'INVALID_EMPLOYEE_ID',
                    'message' => $employeeResult['message'] ?? 'Validasi pegawai F-2 gagal.',
                ], $httpCode);
            }

            $updates['assignee_name'] = $employeeResult['data']['name'];
        }

        $task->update($updates);

        return response()->json([
            'status' => 'success',
            'message' => 'Penugasan tugas berhasil diperbarui.',
            'data' => $task->fresh(),
        ]);
    }
}
