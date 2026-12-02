<?php

namespace App\Http\Controllers\Api\v1;

use App\Enums\DependencyType;
use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskDependency;
use App\Services\TaskDependencyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Enum;

class TaskDependencyController extends Controller
{
    public function __construct(
        protected TaskDependencyService $dependencyService
    ) {}

    /**
     * List dependencies for a task.
     */
    public function index(string $taskId): JsonResponse
    {
        $task = Task::findOrFail($taskId);
        $dependencies = $task->dependencies()->with('prerequisiteTask')->get();

        return response()->json([
            'status' => 'success',
            'data' => $dependencies,
        ]);
    }

    /**
     * Create a dependency for a task (TL/PM only).
     */
    public function store(Request $request, string $taskId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang mengatur dependensi tugas.',
            ], 403);
        }

        $validated = $request->validate([
            'prerequisite_task_id' => ['required', 'uuid', 'exists:tasks,id'],
            'dependency_type' => ['required', new Enum(DependencyType::class)],
        ]);

        $task = Task::findOrFail($taskId);
        $prerequisite = Task::findOrFail($validated['prerequisite_task_id']);
        $type = DependencyType::from($validated['dependency_type']);

        $dependency = $this->dependencyService->addDependency($task, $prerequisite, $type);

        return response()->json([
            'status' => 'success',
            'message' => 'Dependensi tugas berhasil ditambahkan.',
            'data' => $dependency,
        ], 201);
    }

    /**
     * Delete a dependency (TL/PM only).
     */
    public function destroy(Request $request, string $taskId, string $dependencyId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang menghapus dependensi tugas.',
            ], 403);
        }

        $dependency = TaskDependency::where('task_id', $taskId)
            ->where('id', $dependencyId)
            ->firstOrFail();

        $dependency->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Dependensi tugas berhasil dihapus.',
        ]);
    }
}
