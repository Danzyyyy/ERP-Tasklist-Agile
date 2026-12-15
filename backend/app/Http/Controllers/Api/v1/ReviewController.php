<?php

namespace App\Http\Controllers\Api\v1;

use App\Enums\ReviewResult;
use App\Enums\ReviewType;
use App\Enums\TaskStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewLogRequest;
use App\Models\Task;
use App\Models\TaskPmChecklist;
use App\Services\TaskStateMachineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function __construct(
        protected TaskStateMachineService $stateMachine
    ) {}

    /**
     * Submit manual code review or QA test log (FTR-K04-05).
     * If REJECTED, automatically triggers rework path back to DEVELOPMENT.
     * Guarded: Role checks (Developers cannot submit reviews) and terminal state immutability.
     */
    public function submitReview(ReviewLogRequest $request, string $taskId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;
        $task = Task::findOrFail($taskId);

        // Terminal state check
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas yang telah berstatus DONE tidak dapat ditinjau atau diuji ulang.',
            ], 422);
        }

        $reviewType = ReviewType::from($request->input('review_type'));
        $result = ReviewResult::from($request->input('result'));
        $userId = (string) ($authUser['id'] ?? '');

        $isStageOne = in_array($reviewType, [ReviewType::CODE_REVIEW, ReviewType::RESULT_REVIEW], true);
        $assignedActorId = $isStageOne ? $task->reviewer_id : $task->tester_id;

        $isAssignedActor = $assignedActorId !== null && $userId !== '' && $userId === $assignedActorId;
        $isSupervisor = in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true);
        $isLegacyUnassignedTester = $assignedActorId === null && !$isStageOne && $userRole === 'TESTER';

        if (!$isAssignedActor && !$isSupervisor && !$isLegacyUnassignedTester) {
            return response()->json([
                'status' => 'error',
                'message' => "Akses ditolak. Anda tidak ditugaskan sebagai pemeriksa/penguji pada tahap {$reviewType->value} untuk tugas ini.",
            ], 403);
        }

        $log = $this->stateMachine->processReview(
            $task,
            $reviewType,
            $result,
            $authUser['id'] ?? 'user-id',
            $authUser['name'] ?? 'Reviewer',
            $request->input('notes')
        );

        $freshTask = $task->fresh(['reviewLogs']);

        return response()->json([
            'status' => 'success',
            'message' => $result === ReviewResult::REJECTED
                ? "Pemeriksaan {$reviewType->value} ditolak. Tugas otomatis dikembalikan ke IN_PROGRESS (Alur Rework)."
                : "Pemeriksaan {$reviewType->value} berhasil lolos (PASSED).",
            'data' => [
                'log' => $log,
                'task' => $freshTask,
            ],
        ]);
    }

    /**
     * Project Manager checklist verification (FTR-K04-06).
     */
    public function pmVerify(Request $request, string $taskId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');

        if (($authUser['role'] ?? '') !== 'PROJECT_MANAGER') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Project Manager yang berwenang mengisi verifikasi ceklis penyelesaian.',
            ], 403);
        }

        $task = Task::findOrFail($taskId);

        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas telah resmi berstatus DONE.',
            ], 422);
        }

        // TC-03 / DEC-06: checklist MUST be present and all 3 PM checklist sub-items MUST be checked (AND logic)
        $checklist = $request->input('checklist');
        if (!is_array($checklist) || empty($checklist)) {
            return response()->json([
                'status' => 'error',
                'code' => 'PM_VERIFICATION_REQUIRED',
                'message' => 'Checklist verifikasi PM (3 sub-item) wajib diisi dan dicentang sebelum verifikasi dapat dilakukan.',
                'errors' => [
                    'checklist' => ['Checklist verifikasi PM wajib disertakan dan berisi 3 sub-item yang seluruhnya dicentang.'],
                ],
            ], 422);
        }

        foreach (array_keys(TaskPmChecklist::DEFAULT_ITEMS) as $key) {
            $checked = $checklist[$key] ?? null;
            if ($checked === null && array_is_list($checklist)) {
                $found = collect($checklist)->firstWhere('item_key', $key);
                $checked = $found['is_checked'] ?? null;
            }
            if ($checked !== true) {
                return response()->json([
                    'status' => 'error',
                    'code' => 'PM_VERIFICATION_REQUIRED',
                    'message' => "Semua 3 sub-item ceklis PM wajib dicentang (item {$key} belum terpenuhi).",
                    'errors' => [
                        'checklist' => ["Semua 3 sub-item ceklis PM wajib dicentang (item {$key} belum terpenuhi)."],
                    ],
                ], 422);
            }
        }

        $updatedTask = $this->stateMachine->verifyPm(
            $task,
            $authUser['id'] ?? 'pm-id',
            $authUser['name'] ?? 'Project Manager',
            $checklist
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Ceklis verifikasi kelayakan PM berhasil divalidasi. Tombol otorisasi TL kini aktif.',
            'data' => $updatedTask,
        ]);
    }

    /**
     * Technical Lead final sign-off authorization (FTR-K04-06).
     * Requires is_pm_verified = true before moving to DONE.
     */
    public function tlSignoff(Request $request, string $taskId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');

        if (($authUser['role'] ?? '') !== 'TECHNICAL_LEAD') {
            return response()->json([
                'status' => 'error',
                'message' => 'Hanya peran Technical Lead yang berwenang melakukan final sign-off penutupan tugas.',
            ], 403);
        }

        $task = Task::findOrFail($taskId);

        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas telah resmi berstatus DONE.',
            ], 422);
        }

        $updatedTask = $this->stateMachine->signOffTl(
            $task,
            $authUser['id'] ?? 'tl-id',
            $authUser['name'] ?? 'Technical Lead'
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Otorisasi sign-off penutupan tugas oleh Technical Lead berhasil. Tugas resmi berstatus DONE.',
            'data' => $updatedTask,
        ]);
    }
}
