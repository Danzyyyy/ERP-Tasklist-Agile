<?php

namespace App\Services;

use App\Enums\ApprovalStatus;
use App\Enums\ReviewResult;
use App\Enums\ReviewType;
use App\Enums\TaskStatus;
use App\Enums\UserRole;
use App\Models\Task;
use App\Models\TaskApproval;
use App\Models\TaskChangeLog;
use App\Models\TaskPmChecklist;
use App\Models\TaskReviewLog;
use Illuminate\Database\QueryException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TaskStateMachineService
{
    public function __construct(
        protected ExternalIntegrationService $integrationService,
        protected ?TaskDependencyService $dependencyService = null
    ) {
        $this->dependencyService ??= app(TaskDependencyService::class);
    }

    /**
     * Initialize dual-approval and PM checklist records for newly created task.
     */
    public function initiateApprovals(Task $task): void
    {
        TaskApproval::updateOrCreate(
            ['task_id' => $task->id, 'role' => UserRole::TECHNICAL_LEAD->value],
            ['status' => ApprovalStatus::PENDING]
        );

        TaskApproval::updateOrCreate(
            ['task_id' => $task->id, 'role' => UserRole::PROJECT_MANAGER->value],
            ['status' => ApprovalStatus::PENDING]
        );

        $this->initiatePmChecklists($task);
    }

    /**
     * Initialize the 3 standard PM verification checklist sub-items.
     */
    public function initiatePmChecklists(Task $task): void
    {
        foreach (TaskPmChecklist::DEFAULT_ITEMS as $itemKey => $label) {
            TaskPmChecklist::firstOrCreate(
                ['task_id' => $task->id, 'item_key' => $itemKey],
                ['label' => $label, 'is_checked' => false]
            );
        }
    }

    /**
     * Process an approval action from either Technical Lead or Project Manager.
     */
    public function processApproval(
        Task $task,
        string $role,
        string $actionStatus,
        ?string $approverId,
        ?string $approverName,
        ?string $notes = null,
        ?string $token = null
    ): TaskApproval {
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            throw ValidationException::withMessages([
                'status' => ['Persetujuan rilis tidak dapat diubah untuk tugas yang telah berstatus DONE atau CANCELLED.']
            ]);
        }

        if (!in_array($role, [UserRole::TECHNICAL_LEAD->value, UserRole::PROJECT_MANAGER->value], true)) {
            throw ValidationException::withMessages([
                'role' => ['Hanya peran Technical Lead dan Project Manager yang berwenang memberikan persetujuan rilis.']
            ]);
        }

        return DB::transaction(function () use ($task, $role, $actionStatus, $approverId, $approverName, $notes, $token) {
            $approval = TaskApproval::where('task_id', $task->id)
                ->where('role', $role)
                ->firstOrFail();

            $statusEnum = ApprovalStatus::from($actionStatus);

            $approval->update([
                'status' => $statusEnum,
                'approver_id' => $approverId,
                'approver_name' => $approverName,
                'notes' => $notes,
                'actioned_at' => now(),
            ]);

            if ($statusEnum === ApprovalStatus::REJECTED) {
                $task->update(['status' => TaskStatus::TODO]);
                $task->unsetRelation('approvals');
                return $approval->fresh();
            }

            // Check if both TL and PM have APPROVED
            $allApprovals = TaskApproval::where('task_id', $task->id)->get();
            $isTlApproved = $allApprovals->firstWhere('role', UserRole::TECHNICAL_LEAD->value)?->status === ApprovalStatus::APPROVED;
            $isPmApproved = $allApprovals->firstWhere('role', UserRole::PROJECT_MANAGER->value)?->status === ApprovalStatus::APPROVED;

            if ($isTlApproved && $isPmApproved) {
                $task->loadMissing('module');
                $projectId = $task->module?->project_id;

                if ($projectId) {
                    $readiness = $this->integrationService->getE3ExecutionReadiness($projectId, $token);

                    if (!$readiness['success']) {
                        $statusCode = $readiness['status'] ?? 503;
                        if ($statusCode === 403) {
                            throw new HttpResponseException(response()->json([
                                'status' => 'error',
                                'code' => $readiness['code'] ?? 'E3_UNVERIFIED',
                                'verified' => false,
                                'traceId' => $readiness['traceId'] ?? null,
                                'message' => $readiness['message'] ?? 'Status Modul E-3 belum terverifikasi (HTTP 403 Forbidden).',
                            ], 403));
                        }
                        if ($statusCode >= 500) {
                            throw new HttpResponseException(response()->json([
                                'status' => 'error',
                                'code' => $readiness['code'] ?? 'UPSTREAM_UNAVAILABLE',
                                'traceId' => $readiness['traceId'] ?? null,
                                'message' => $readiness['message'] ?? 'Layanan Modul E-3 tidak tersedia.',
                            ], 503));
                        }

                        throw ValidationException::withMessages([
                            'execution_readiness' => [$readiness['message'] ?? 'Validasi kesiapan eksekusi Modul E-3 gagal.'],
                        ]);
                    }

                    if (!($readiness['data']['readyForExecution'] ?? false)) {
                        throw ValidationException::withMessages([
                            'execution_readiness' => ['Tugas tidak dapat dirilis karena Kickoff / MoM proyek pada Modul E-3 belum selesai (readyForExecution: false).'],
                        ]);
                    }
                }

                // Task remains in TODO column; releaseState attribute reflects RELEASED
                if ($task->status !== TaskStatus::TODO) {
                    $task->update(['status' => TaskStatus::TODO]);
                }
            }

            $task->unsetRelation('approvals');

            return $approval->fresh();
        });
    }

    /**
     * Transition task through the 4-column Kanban lifecycle (TODO, IN_PROGRESS, IN_REVIEW, DONE).
     */
    public function transitionStatus(
        Task $task,
        TaskStatus $targetStatus,
        ?string $assigneeId = null,
        ?string $assigneeName = null,
        bool $confirmWarnings = false,
        ?string $actorId = null,
        ?string $actorName = null
    ): Task {
        // Enforce rule: Terminal state protection - DONE and CANCELLED tasks cannot move
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            throw ValidationException::withMessages([
                'status' => ['Tugas yang telah berstatus DONE bersifat final dan tidak dapat diubah kembali ke fase lain.']
            ]);
        }

        // Enforce rule: Unreleased TODO tasks (releaseState !== RELEASED) cannot move on Kanban
        if ($task->status === TaskStatus::TODO && $targetStatus !== TaskStatus::TODO && !$task->isReleased()) {
            throw ValidationException::withMessages([
                'status' => ['Tugas masih berstatus DRAFT dan belum disetujui rilis (Dual-Approval) oleh TL dan PM.']
            ]);
        }

        // Enforce rule: To move to IN_PROGRESS, assignee and prerequisite dependencies must be satisfied
        if ($targetStatus === TaskStatus::IN_PROGRESS) {
            if (empty($assigneeId) && empty($task->assignee_id)) {
                throw ValidationException::withMessages([
                    'assignee' => ['Tentukan pelaksana (assignee) sebelum memulai pengerjaan tugas.']
                ]);
            }

            $depCheck = $this->dependencyService->evaluateForStart($task);
            if (!empty($depCheck['hardBlocks'])) {
                $codes = implode(', ', array_column($depCheck['hardBlocks'], 'taskCode'));
                throw ValidationException::withMessages([
                    'dependencies' => ["Tugas belum dapat dimulai karena prasyarat HARD_BLOCK belum DONE: {$codes}."],
                ]);
            }

            if (!empty($depCheck['warnings']) && !$confirmWarnings) {
                throw new HttpResponseException(response()->json([
                    'status' => 'warning',
                    'code' => 'DEPENDENCY_WARNING_CONFIRMATION_REQUIRED',
                    'requiresConfirmation' => true,
                    'message' => 'Prasyarat WARNING belum DONE. Konfirmasi diperlukan untuk melanjutkan.',
                    'warnings' => $depCheck['warnings'],
                ], 409));
            }
        }

        // Enforce rule: To move to DONE, dual verification & sign-off is required
        if ($targetStatus === TaskStatus::DONE) {
            if (!$task->is_pm_verified) {
                throw ValidationException::withMessages([
                    'verification' => ['Verifikasi ceklis PM wajib dipenuhi sebelum tugas dapat berstatus Done.']
                ]);
            }
            if (!$task->is_tl_signed) {
                throw ValidationException::withMessages([
                    'signoff' => ['Otorisasi sign-off khusus Technical Lead wajib dipenuhi sebelum tugas dapat berstatus Done.']
                ]);
            }
        }

        $oldStatus = $task->status?->value;
        $resolvedActorId = $actorId ?: ($assigneeId ?: ($task->assignee_id ?: 'system'));
        $resolvedActorName = $actorName ?: ($assigneeName ?: ($task->assignee_name ?: 'System'));

        return DB::transaction(function () use ($task, $targetStatus, $assigneeId, $assigneeName, $oldStatus, $resolvedActorId, $resolvedActorName) {
            if ($targetStatus === TaskStatus::IN_PROGRESS) {
                if ($assigneeId) {
                    $task->assignee_id = $assigneeId;
                    $task->assignee_name = $assigneeName ?? $task->assignee_name;
                }

                if (!$task->started_at) {
                    $task->started_at = now();
                }
            }

            if ($targetStatus === TaskStatus::DONE) {
                $task->completed_at = $task->completed_at ?? now();
            }

            $task->status = $targetStatus;
            $task->save();

            if ($oldStatus !== $targetStatus->value) {
                TaskChangeLog::create([
                    'task_id' => $task->id,
                    'action_type' => 'STATUS_TRANSITION',
                    'mom_reference_id' => null,
                    'reason' => "Transisi status tugas dari {$oldStatus} ke {$targetStatus->value}.",
                    'old_values' => ['status' => $oldStatus],
                    'new_values' => [
                        'status' => $targetStatus->value,
                        'started_at' => $task->started_at?->toIso8601String(),
                        'completed_at' => $task->completed_at?->toIso8601String(),
                    ],
                    'changed_by_id' => $resolvedActorId,
                    'changed_by_name' => $resolvedActorName,
                ]);
            }

            return $task->fresh(['approvals', 'pmChecklists']);
        });
    }

    /**
     * Record a manual review/testing log for IN_REVIEW sub-stages and execute rework transition if rejected.
     * Idempotent per (task_id, review_cycle, review_type, reviewer_id): duplicates return 409 DUPLICATE_REVIEW.
     */
    public function processReview(
        Task $task,
        ReviewType $reviewType,
        ReviewResult $result,
        string $reviewerId,
        string $reviewerName,
        ?string $notes = null,
        ?int $reviewCycle = null
    ): TaskReviewLog {
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            throw ValidationException::withMessages([
                'status' => ['Tugas yang telah berstatus DONE tidak dapat ditinjau atau diuji ulang.'],
            ]);
        }

        if ($task->status !== TaskStatus::IN_REVIEW) {
            throw ValidationException::withMessages([
                'status' => ['Peninjauan hanya dapat dilakukan saat tugas berstatus IN_REVIEW.'],
            ]);
        }

        $stages = $task->expectedReviewStages();
        if (!in_array($reviewType, $stages, true)) {
            $taskTypeVal = ($task->task_type ?? \App\Enums\TaskType::DEVELOPMENT)->value;
            $allowed = implode(', ', array_map(fn (ReviewType $s) => $s->value, $stages));
            throw ValidationException::withMessages([
                'review_type' => ["Tahap {$reviewType->value} tidak sesuai untuk tipe tugas {$taskTypeVal}. Tahap yang berlaku: {$allowed}."],
            ]);
        }

        if ($result === ReviewResult::REJECTED && trim((string) $notes) === '') {
            throw ValidationException::withMessages([
                'notes' => ['Catatan temuan wajib diisi saat menolak (REJECTED) hasil peninjauan.'],
            ]);
        }

        // Enforce sequential stage order: Stage 2 requires Stage 1 PASSED since the last rejection
        if ($reviewType === $stages[1]) {
            $logs = TaskReviewLog::where('task_id', $task->id)
                ->orderBy('created_at', 'asc')
                ->orderBy('id', 'asc')
                ->get();

            $stage1PassedSinceLastReject = false;
            foreach ($logs as $existingLog) {
                if ($existingLog->result === ReviewResult::REJECTED) {
                    $stage1PassedSinceLastReject = false;
                } elseif ($existingLog->review_type === $stages[0] && $existingLog->result === ReviewResult::PASSED) {
                    $stage1PassedSinceLastReject = true;
                }
            }

            if (!$stage1PassedSinceLastReject) {
                throw ValidationException::withMessages([
                    'review_type' => ["Tahap {$stages[0]->value} wajib lulus (PASSED) terlebih dahulu sebelum {$stages[1]->value}."],
                ]);
            }
        }

        // Derive current review cycle (1 + total prior REJECTED reviews on this task)
        $currentCycle = $reviewCycle ?? (1 + TaskReviewLog::where('task_id', $task->id)
            ->where('result', ReviewResult::REJECTED->value)
            ->count());

        // AU-06 Idempotency guard: prevent duplicate log for (task_id, review_cycle, review_type, reviewer_id)
        $existingDuplicate = TaskReviewLog::where('task_id', $task->id)
            ->where('review_cycle', $currentCycle)
            ->where('review_type', $reviewType->value)
            ->where('reviewer_id', $reviewerId)
            ->first();

        if ($existingDuplicate !== null) {
            throw new HttpResponseException(response()->json([
                'status' => 'error',
                'code' => 'DUPLICATE_REVIEW',
                'message' => "Peninjauan {$reviewType->value} pada siklus ke-{$currentCycle} oleh pemeriksa ini sudah tercatat.",
                'data' => [
                    'existingLog' => $existingDuplicate,
                ],
            ], 409));
        }

        try {
            return DB::transaction(function () use ($task, $currentCycle, $reviewType, $result, $reviewerId, $reviewerName, $notes) {
                $oldStatus = $task->status?->value;
                $oldRework = (bool) $task->is_rework;

                $log = TaskReviewLog::create([
                    'task_id' => $task->id,
                    'review_cycle' => $currentCycle,
                    'review_type' => $reviewType,
                    'result' => $result,
                    'reviewer_id' => $reviewerId,
                    'reviewer_name' => $reviewerName,
                    'notes' => $notes ?? '',
                ]);

                if ($result === ReviewResult::REJECTED) {
                    // Rework loop: revert to IN_PROGRESS, mark is_rework=true, reset PM verification
                    $task->update([
                        'status' => TaskStatus::IN_PROGRESS,
                        'is_rework' => true,
                        'is_pm_verified' => false,
                        'pm_verified_at' => null,
                        'pm_verified_by' => null,
                    ]);

                    TaskChangeLog::create([
                        'task_id' => $task->id,
                        'action_type' => 'STATUS_TRANSITION',
                        'mom_reference_id' => null,
                        'reason' => "Rework ({$reviewType->value} ditolak): " . trim((string) $notes),
                        'old_values' => [
                            'status' => $oldStatus,
                            'is_rework' => $oldRework,
                        ],
                        'new_values' => [
                            'status' => TaskStatus::IN_PROGRESS->value,
                            'is_rework' => true,
                        ],
                        'changed_by_id' => $reviewerId,
                        'changed_by_name' => $reviewerName,
                    ]);
                }

                return $log;
            });
        } catch (QueryException $e) {
            $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
            if ($sqlState === '23000' || $sqlState === '23505' || str_contains(strtolower($e->getMessage()), 'unique')) {
                throw new HttpResponseException(response()->json([
                    'status' => 'error',
                    'code' => 'DUPLICATE_REVIEW',
                    'message' => "Peninjauan {$reviewType->value} pada siklus ke-{$currentCycle} oleh pemeriksa ini sudah tercatat.",
                ], 409));
            }
            throw $e;
        }
    }

    /**
     * PM Checklist Verification (3 sub-items, mandatory AND logic — DEC-06 / TC-03).
     */
    public function verifyPm(Task $task, string $pmId, string $pmName, ?array $checklistItems = null): Task
    {
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            throw ValidationException::withMessages([
                'status' => ['Tugas telah resmi berstatus DONE.']
            ]);
        }

        if (!is_array($checklistItems) || empty($checklistItems)) {
            throw new HttpResponseException(response()->json([
                'status' => 'error',
                'code' => 'PM_VERIFICATION_REQUIRED',
                'message' => 'Checklist verifikasi PM (3 sub-item) wajib diisi dan dicentang sebelum verifikasi dapat dilakukan.',
                'errors' => [
                    'checklist' => ['Checklist verifikasi PM wajib disertakan dan berisi 3 sub-item yang seluruhnya dicentang.'],
                ],
            ], 422));
        }

        foreach (array_keys(TaskPmChecklist::DEFAULT_ITEMS) as $key) {
            $checked = $checklistItems[$key] ?? null;
            if ($checked === null && array_is_list($checklistItems)) {
                $found = collect($checklistItems)->firstWhere('item_key', $key);
                $checked = $found['is_checked'] ?? null;
            }
            if ($checked !== true) {
                throw new HttpResponseException(response()->json([
                    'status' => 'error',
                    'code' => 'PM_VERIFICATION_REQUIRED',
                    'message' => "Semua 3 sub-item ceklis PM wajib dicentang (item {$key} belum terpenuhi).",
                    'errors' => [
                        'checklist' => ["Semua 3 sub-item ceklis PM wajib dicentang (item {$key} belum terpenuhi)."],
                    ],
                ], 422));
            }
        }

        return DB::transaction(function () use ($task, $pmName) {
            $this->initiatePmChecklists($task);

            $now = now();
            TaskPmChecklist::where('task_id', $task->id)->update([
                'is_checked' => true,
                'checked_by' => $pmName,
                'checked_at' => $now,
            ]);

            $task->update([
                'is_pm_verified' => true,
                'pm_verified_at' => $now,
                'pm_verified_by' => $pmName,
            ]);

            return $task->fresh(['pmChecklists', 'approvals']);
        });
    }

    /**
     * TL Sign-off authorization.
     * Atomically transitions task to DONE and records TaskChangeLog (AU-01).
     */
    public function signOffTl(Task $task, string $tlId, string $tlName): Task
    {
        if (in_array($task->status, [TaskStatus::DONE, TaskStatus::CANCELLED], true)) {
            throw ValidationException::withMessages([
                'status' => ['Tugas telah resmi berstatus DONE.']
            ]);
        }

        if (!$task->is_pm_verified) {
            throw ValidationException::withMessages([
                'verification' => ['Verifikasi ceklis PM wajib dipenuhi sebelum TL dapat mengesahkan tugas menjadi Done.']
            ]);
        }

        return DB::transaction(function () use ($task, $tlId, $tlName) {
            $oldStatus = $task->status?->value;
            $now = now();
            $completedAt = $task->completed_at ?? $now;

            $task->update([
                'is_tl_signed' => true,
                'tl_signed_at' => $now,
                'tl_signed_by' => $tlName,
                'status' => TaskStatus::DONE,
                'completed_at' => $completedAt,
            ]);

            TaskChangeLog::create([
                'task_id' => $task->id,
                'action_type' => 'STATUS_TRANSITION',
                'mom_reference_id' => null,
                'reason' => "Otorisasi sign-off Technical Lead: transisi status dari {$oldStatus} ke DONE.",
                'old_values' => [
                    'status' => $oldStatus,
                    'is_tl_signed' => false,
                ],
                'new_values' => [
                    'status' => TaskStatus::DONE->value,
                    'is_tl_signed' => true,
                    'completed_at' => $completedAt->toIso8601String(),
                ],
                'changed_by_id' => $tlId,
                'changed_by_name' => $tlName,
            ]);

            return $task->fresh(['pmChecklists', 'approvals', 'changeLogs']);
        });
    }
}
