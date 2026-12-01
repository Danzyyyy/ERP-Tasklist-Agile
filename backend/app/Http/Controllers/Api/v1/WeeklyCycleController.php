<?php

namespace App\Http\Controllers\Api\v1;

use App\Enums\TaskStatus;
use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskChangeLog;
use App\Models\WeeklyCycle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WeeklyCycleController extends Controller
{
    /**
     * Weekly cycle closeout: ROLLOVER or RETURN_TO_BACKLOG (single or batch) in one transaction.
     * Restricted exclusively to PROJECT_MANAGER.
     */
    public function rollover(Request $request, string $projectId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        if (($authUser['role'] ?? null) !== 'PROJECT_MANAGER') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Project Manager yang berwenang melakukan penutupan siklus mingguan.',
            ], 403);
        }

        // Normalize single-task shorthand into decisions array
        if (!$request->has('decisions') && $request->filled('task_id')) {
            $request->merge([
                'decisions' => [[
                    'task_id' => $request->input('task_id'),
                    'action' => $request->input('action'),
                    'reason' => $request->input('reason'),
                    'new_target_deadline' => $request->input('new_target_deadline'),
                ]],
            ]);
        }

        $validated = $request->validate([
            'source_cycle_label' => ['nullable', 'string', 'max:64'],
            'target_cycle_label' => ['required', 'string', 'max:64'],
            'target_start_date' => ['nullable', 'date'],
            'target_end_date' => ['nullable', 'date'],
            'decisions' => ['required', 'array', 'min:1'],
            'decisions.*.task_id' => ['required', 'uuid', 'exists:tasks,id'],
            'decisions.*.action' => ['required', 'string', 'in:ROLLOVER,RETURN_TO_BACKLOG'],
            'decisions.*.reason' => ['nullable', 'string'],
            'decisions.*.new_target_deadline' => ['nullable', 'date'],
        ]);

        $actorId = (string) ($authUser['id'] ?? 'pm-id');
        $actorName = (string) ($authUser['name'] ?? 'Project Manager');

        $result = DB::transaction(function () use ($validated, $projectId, $actorId, $actorName) {
            $targetCycle = WeeklyCycle::firstOrCreate(
                [
                    'project_id' => $projectId,
                    'cycle_label' => $validated['target_cycle_label'],
                ],
                [
                    'start_date' => $validated['target_start_date'] ?? now()->toDateString(),
                    'end_date' => $validated['target_end_date'] ?? now()->addDays(7)->toDateString(),
                    'status' => 'OPEN',
                ]
            );

            $processed = [];

            foreach ($validated['decisions'] as $index => $decision) {
                $task = Task::with(['module', 'weeklyCycle'])->findOrFail($decision['task_id']);

                if ($task->module?->project_id !== $projectId) {
                    throw ValidationException::withMessages([
                        "decisions.{$index}.task_id" => ["Tugas {$task->task_code} bukan milik proyek {$projectId}."],
                    ]);
                }

                if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
                    throw ValidationException::withMessages([
                        "decisions.{$index}.task_id" => ["Tugas {$task->task_code} sudah berstatus {$task->status->value} dan tidak dapat di-rollover."],
                    ]);
                }

                $oldValues = [
                    'status' => $task->status?->value,
                    'weekly_cycle_id' => $task->weekly_cycle_id,
                    'weekly_cycle_label' => $task->weeklyCycle?->cycle_label,
                    'rollover_count' => $task->rollover_count,
                    'target_deadline' => $task->target_deadline?->toIso8601String(),
                    'assignee_id' => $task->assignee_id,
                    'assignee_name' => $task->assignee_name,
                ];

                if ($decision['action'] === 'ROLLOVER') {
                    $task->weekly_cycle_id = $targetCycle->id;
                    $task->rollover_count = ($task->rollover_count ?? 0) + 1;
                    if (!empty($decision['new_target_deadline'])) {
                        $task->target_deadline = $decision['new_target_deadline'];
                    }
                    $task->save();

                    $newValues = [
                        'status' => $task->status?->value,
                        'weekly_cycle_id' => $targetCycle->id,
                        'weekly_cycle_label' => $targetCycle->cycle_label,
                        'rollover_count' => $task->rollover_count,
                        'target_deadline' => $task->target_deadline?->toIso8601String(),
                        'assignee_id' => $task->assignee_id,
                        'assignee_name' => $task->assignee_name,
                    ];
                } else {
                    // RETURN_TO_BACKLOG
                    $task->weekly_cycle_id = null;
                    $task->status = TaskStatus::TODO;
                    $task->assignee_id = null;
                    $task->assignee_name = null;
                    $task->save();

                    $newValues = [
                        'status' => TaskStatus::TODO->value,
                        'weekly_cycle_id' => null,
                        'weekly_cycle_label' => null,
                        'rollover_count' => $task->rollover_count,
                        'target_deadline' => $task->target_deadline?->toIso8601String(),
                        'assignee_id' => null,
                        'assignee_name' => null,
                    ];
                }

                TaskChangeLog::create([
                    'task_id' => $task->id,
                    'action_type' => $decision['action'],
                    'mom_reference_id' => null,
                    'reason' => $decision['reason'] ?? "Penutupan siklus mingguan: {$decision['action']}",
                    'old_values' => $oldValues,
                    'new_values' => $newValues,
                    'changed_by_id' => $actorId,
                    'changed_by_name' => $actorName,
                ]);

                $processed[] = $task->fresh(['weeklyCycle', 'changeLogs']);
            }

            if (!empty($validated['source_cycle_label'])) {
                WeeklyCycle::where('project_id', $projectId)
                    ->where('cycle_label', $validated['source_cycle_label'])
                    ->update([
                        'status' => 'CLOSED',
                        'closed_at' => now(),
                        'closed_by' => $actorName,
                    ]);
            }

            return [
                'targetCycle' => $targetCycle->fresh(),
                'processedCount' => count($processed),
                'tasks' => $processed,
            ];
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Penutupan siklus mingguan dan rollover berhasil diproses.',
            'data' => $result,
        ]);
    }

    /**
     * Active task modification or cancellation requiring a D-3 MoM Reference ID and reason.
     * Restricted exclusively to PROJECT_MANAGER.
     */
    public function activeChange(Request $request, string $taskId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        if (($authUser['role'] ?? null) !== 'PROJECT_MANAGER') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Project Manager yang berwenang mengubah tugas aktif dengan referensi MoM.',
            ], 403);
        }

        $validated = $request->validate([
            'mom_reference_id' => ['required', 'string', 'min:3', 'max:100'],
            'reason' => ['required', 'string', 'min:5'],
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'complexity_weight' => ['sometimes', 'string', 'in:LOW,MEDIUM,HIGH'],
            'estimated_man_hours' => ['sometimes', 'numeric', 'min:0.5'],
            'target_deadline' => ['sometimes', 'date'],
            'status' => ['sometimes', 'string', 'in:CANCELLED'],
        ], [
            'mom_reference_id.required' => 'MoM Reference ID (D-3) wajib diisi untuk mengubah tugas aktif.',
            'reason.required' => 'Alasan perubahan tugas aktif wajib diisi.',
        ]);

        $actorId = (string) ($authUser['id'] ?? 'pm-id');
        $actorName = (string) ($authUser['name'] ?? 'Project Manager');

        $payload = DB::transaction(function () use ($validated, $taskId, $actorId, $actorName) {
            $task = Task::findOrFail($taskId);

            if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Tugas berstatus {$task->status->value} bersifat final dan tidak dapat diubah."],
                ]);
            }

            $modifiableFields = [
                'title',
                'description',
                'complexity_weight',
                'estimated_man_hours',
                'target_deadline',
                'status',
            ];

            $oldValues = [];
            $newValues = [];

            foreach ($modifiableFields as $field) {
                if (array_key_exists($field, $validated)) {
                    $oldRaw = $task->{$field};
                    $oldValues[$field] = match (true) {
                        $oldRaw instanceof \BackedEnum => $oldRaw->value,
                        $oldRaw instanceof \DateTimeInterface => $oldRaw->toIso8601String(),
                        default => $oldRaw,
                    };

                    $task->{$field} = $validated[$field];
                }
            }

            if (empty($oldValues)) {
                throw ValidationException::withMessages([
                    'changes' => ['Minimal satu field perubahan tugas (atau status CANCELLED) harus disertakan.'],
                ]);
            }

            $task->save();
            $fresh = $task->fresh();

            foreach (array_keys($oldValues) as $field) {
                $newRaw = $fresh->{$field};
                $newValues[$field] = match (true) {
                    $newRaw instanceof \BackedEnum => $newRaw->value,
                    $newRaw instanceof \DateTimeInterface => $newRaw->toIso8601String(),
                    default => $newRaw,
                };
            }

            $actionType = (($validated['status'] ?? null) === TaskStatus::CANCELLED->value)
                ? 'CANCELLED'
                : 'ACTIVE_CHANGE';

            $log = TaskChangeLog::create([
                'task_id' => $fresh->id,
                'action_type' => $actionType,
                'mom_reference_id' => $validated['mom_reference_id'],
                'reason' => $validated['reason'],
                'old_values' => $oldValues,
                'new_values' => $newValues,
                'changed_by_id' => $actorId,
                'changed_by_name' => $actorName,
            ]);

            return [
                'task' => $fresh->load(['changeLogs']),
                'changeLog' => $log,
            ];
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Perubahan tugas aktif dan log MoM berhasil dicatat.',
            'data' => $payload,
        ]);
    }

    /**
     * Audit trail timeline of task changes.
     */
    public function changeLogs(string $taskId): JsonResponse
    {
        $task = Task::findOrFail($taskId);
        $logs = TaskChangeLog::where('task_id', $task->id)
            ->orderBy('created_at', 'desc')
            ->orderBy('id', 'desc')
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $logs,
        ]);
    }
}
