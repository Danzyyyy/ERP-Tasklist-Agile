<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\ReviewResult;
use App\Enums\ReviewType;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Enums\UserRole;
use App\Models\Module;
use App\Models\Task;
use App\Models\TaskApproval;
use App\Models\TaskChangeLog;
use App\Models\TaskReviewLog;
use App\Services\TaskStateMachineService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Exceptions\HttpResponseException;
use Tests\TestCase;

class LiveAuditFindingsP20Test extends TestCase
{
    use RefreshDatabase;

    private Module $module;

    protected function setUp(): void
    {
        parent::setUp();

        $this->module = Module::create([
            'project_id' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
            'code' => 'MOD-P20-AUDIT',
            'name' => 'Audit Findings P-20 Module',
        ]);
    }

    private function createReleasedTask(TaskStatus $status = TaskStatus::IN_REVIEW, array $extra = []): Task
    {
        $task = Task::create(array_merge([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-P20-' . rand(100, 999),
            'title' => 'P-20 Verification Task',
            'task_type' => TaskType::DEVELOPMENT,
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(4),
            'status' => $status,
            'assignee_id' => '01926df4-0003-7000-8000-000000000003',
            'assignee_name' => 'Ariel (Employee)',
        ], $extra));

        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::TECHNICAL_LEAD->value,
            'status' => ApprovalStatus::APPROVED,
        ]);
        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::PROJECT_MANAGER->value,
            'status' => ApprovalStatus::APPROVED,
        ]);

        return $task;
    }

    /**
     * TC-03: pmVerify without body or incomplete checklist must return 422 PM_VERIFICATION_REQUIRED;
     * with complete 3-item checklist must return 200.
     */
    public function test_tc03_pm_verify_rejects_empty_or_incomplete_checklist_and_accepts_all_three(): void
    {
        $task = $this->createReleasedTask(TaskStatus::IN_REVIEW);

        // 1. Empty body -> 422 PM_VERIFICATION_REQUIRED
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/pm-verify")
            ->assertStatus(422)
            ->assertJsonPath('code', 'PM_VERIFICATION_REQUIRED')
            ->assertJsonValidationErrors(['checklist']);

        $this->assertFalse($task->fresh()->is_pm_verified);

        // 2. Empty checklist array -> 422 PM_VERIFICATION_REQUIRED
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/pm-verify", [
            'checklist' => [],
        ])->assertStatus(422)
            ->assertJsonPath('code', 'PM_VERIFICATION_REQUIRED');

        // 3. Partial checklist (only 2 of 3 true) -> 422 PM_VERIFICATION_REQUIRED
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/pm-verify", [
            'checklist' => [
                'DELIVERABLE_MATCHES_SCOPE' => true,
                'REVIEW_AND_TEST_PASSED' => true,
                'DOCUMENTATION_AND_HANDOVER_READY' => false,
            ],
        ])->assertStatus(422)
            ->assertJsonPath('code', 'PM_VERIFICATION_REQUIRED');

        // 4. Service-level verifyPm also refuses null/empty checklist
        $stateMachine = app(TaskStateMachineService::class);
        try {
            $stateMachine->verifyPm($task, 'pm-id', 'PM Uji', null);
            $this->fail('Expected HttpResponseException 422 PM_VERIFICATION_REQUIRED');
        } catch (HttpResponseException $e) {
            $this->assertEquals(422, $e->getResponse()->getStatusCode());
            $this->assertEquals('PM_VERIFICATION_REQUIRED', $e->getResponse()->getData(true)['code']);
        }

        // 5. All 3 checklist items true -> 200 OK
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/pm-verify", [
            'checklist' => [
                'DELIVERABLE_MATCHES_SCOPE' => true,
                'REVIEW_AND_TEST_PASSED' => true,
                'DOCUMENTATION_AND_HANDOVER_READY' => true,
            ],
        ])->assertStatus(200);

        $this->assertTrue($task->fresh()->is_pm_verified);
    }

    /**
     * AU-01: Every status transition (including tlSignoff -> DONE) MUST write TaskChangeLog,
     * and GET /tasks/{taskId}/change-logs returns the transition entries after task DONE.
     */
    public function test_au01_status_transitions_and_tl_signoff_write_task_change_logs(): void
    {
        $task = $this->createReleasedTask(TaskStatus::TODO);

        // TODO -> IN_PROGRESS
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$task->id}/status", [
            'status' => 'IN_PROGRESS',
        ])->assertStatus(200);

        // IN_PROGRESS -> IN_REVIEW
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$task->id}/status", [
            'status' => 'IN_REVIEW',
        ])->assertStatus(200);

        // PM Verify (3 items)
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/pm-verify", [
            'checklist' => [
                'DELIVERABLE_MATCHES_SCOPE' => true,
                'REVIEW_AND_TEST_PASSED' => true,
                'DOCUMENTATION_AND_HANDOVER_READY' => true,
            ],
        ])->assertStatus(200);

        // TL Sign-off -> DONE
        $this->withJwt('TL')->patchJson("/api/v1/tasks/{$task->id}/tl-signoff")
            ->assertStatus(200);

        $this->assertEquals(TaskStatus::DONE, $task->fresh()->status);

        // Verify GET /api/v1/tasks/{taskId}/change-logs returns all 3 transitions including DONE
        $logsRes = $this->withJwt('PM')->getJson("/api/v1/tasks/{$task->id}/change-logs");
        $logsRes->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $logs = $logsRes->json('data');
        $this->assertCount(3, $logs);

        $transitions = array_map(
            fn (array $log) => ($log['old_values']['status'] ?? '') . '->' . ($log['new_values']['status'] ?? ''),
            $logs
        );

        $this->assertContains('TODO->IN_PROGRESS', $transitions);
        $this->assertContains('IN_PROGRESS->IN_REVIEW', $transitions);
        $this->assertContains('IN_REVIEW->DONE', $transitions);

        // Confirm actor & timestamp present on the DONE change log
        $doneLog = collect($logs)->first(fn (array $l) => ($l['new_values']['status'] ?? null) === 'DONE');
        $this->assertNotNull($doneLog);
        $this->assertEquals('STATUS_TRANSITION', $doneLog['action_type']);
        $this->assertNotEmpty($doneLog['changed_by_id']);
        $this->assertNotEmpty($doneLog['changed_by_name']);
        $this->assertNotEmpty($doneLog['created_at']);
    }

    /**
     * AU-06: Submitting the same review twice in the same cycle returns 409 DUPLICATE_REVIEW
     * and creates only 1 log; after a rejection rework cycle, a new cycle allows re-review.
     */
    public function test_au06_duplicate_review_returns_409_and_rework_advances_review_cycle(): void
    {
        $task = $this->createReleasedTask(TaskStatus::IN_REVIEW);

        // First submission (cycle 1) -> 200 OK
        $first = $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Review pertama lulus.',
        ]);
        $first->assertStatus(200)
            ->assertJsonPath('data.log.review_cycle', 1);

        $this->assertEquals(1, TaskReviewLog::where('task_id', $task->id)->count());

        // Second identical submission in cycle 1 -> 409 DUPLICATE_REVIEW, still only 1 log
        $duplicate = $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Review pertama lulus.',
        ]);
        $duplicate->assertStatus(409)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'DUPLICATE_REVIEW');

        $this->assertEquals(1, TaskReviewLog::where('task_id', $task->id)->count());

        // Verify DB-level unique guard rejects raw duplicate insert
        $existing = TaskReviewLog::where('task_id', $task->id)->firstOrFail();
        $this->expectException(QueryException::class);
        TaskReviewLog::create([
            'task_id' => $task->id,
            'review_cycle' => $existing->review_cycle,
            'review_type' => ReviewType::CODE_REVIEW,
            'result' => ReviewResult::PASSED,
            'reviewer_id' => $existing->reviewer_id,
            'reviewer_name' => $existing->reviewer_name,
            'notes' => 'Direct duplicate bypass attempt',
        ]);
    }

    public function test_au06_new_review_cycle_after_rejection_succeeds_and_writes_rework_change_log(): void
    {
        $task = $this->createReleasedTask(TaskStatus::IN_REVIEW);

        // Cycle 1: TL rejects CODE_REVIEW -> IN_PROGRESS + TaskChangeLog
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'REJECTED',
            'notes' => 'Perlu perbaikan validasi.',
        ])->assertStatus(200)
            ->assertJsonPath('data.log.review_cycle', 1);

        $this->assertEquals(TaskStatus::IN_PROGRESS, $task->fresh()->status);
        $this->assertTrue(
            TaskChangeLog::where('task_id', $task->id)
                ->where('action_type', 'STATUS_TRANSITION')
                ->get()
                ->contains(fn (TaskChangeLog $l) => ($l->old_values['status'] ?? null) === 'IN_REVIEW' && ($l->new_values['status'] ?? null) === 'IN_PROGRESS')
        );

        // Developer re-submits to IN_REVIEW
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$task->id}/status", [
            'status' => 'IN_REVIEW',
        ])->assertStatus(200);

        // Cycle 2: Same TL can submit CODE_REVIEW PASSED because cycle incremented to 2
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Sudah diperbaiki di siklus 2.',
        ])->assertStatus(200)
            ->assertJsonPath('data.log.review_cycle', 2);

        // Duplicate in cycle 2 -> 409 DUPLICATE_REVIEW
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Submit ulang siklus 2.',
        ])->assertStatus(409)
            ->assertJsonPath('code', 'DUPLICATE_REVIEW');

        $this->assertEquals(2, TaskReviewLog::where('task_id', $task->id)->count());
    }
}
