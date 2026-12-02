<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Enums\UserRole;
use App\Models\Module;
use App\Models\Task;
use App\Models\TaskApproval;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaskReviewStagesTest extends TestCase
{
    use RefreshDatabase;

    private Module $module;

    protected function setUp(): void
    {
        parent::setUp();

        $this->module = Module::create([
            'project_id' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
            'code' => 'MOD-REV-STAGE',
            'name' => 'Review Stages Test Module',
        ]);
    }

    private function createReleasedInReviewTask(TaskType $taskType, array $extra = []): Task
    {
        $task = Task::create(array_merge([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-REV-' . rand(100, 999),
            'title' => "Task {$taskType->value}",
            'task_type' => $taskType,
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 6.0,
            'target_deadline' => now()->addDays(3),
            'status' => TaskStatus::IN_REVIEW,
            'assignee_id' => '01926df4-0003-7000-8000-000000000003',
            'assignee_name' => 'Ariel',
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

    public function test_development_task_passes_code_review_then_qa_testing_and_rejects_wrong_order_or_type(): void
    {
        $task = $this->createReleasedInReviewTask(TaskType::DEVELOPMENT);

        // Wrong review_type for DEVELOPMENT
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'RESULT_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Salah tipe review',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['review_type']);

        // Skipping Stage 1 (CODE_REVIEW) -> QA_TESTING directly must fail 422
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'PASSED',
            'notes' => 'Lompat tahap',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['review_type']);

        // Stage 1: CODE_REVIEW PASSED
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Kode bersih dan teruji.',
        ])->assertStatus(200);

        $this->assertEquals(TaskStatus::IN_REVIEW, $task->fresh()->status);

        // Stage 2: QA_TESTING PASSED
        $this->withJwt('TESTER')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'PASSED',
            'notes' => 'Semua skenario QA lulus.',
        ])->assertStatus(200);

        $this->assertEquals(TaskStatus::IN_REVIEW, $task->fresh()->status);
    }

    public function test_development_reject_requires_notes_and_reverts_both_stages_to_in_progress_with_rework(): void
    {
        $task = $this->createReleasedInReviewTask(TaskType::DEVELOPMENT);

        // Reject without notes -> 422
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'REJECTED',
            'notes' => '   ',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['notes']);

        // Reject at CODE_REVIEW with notes -> IN_PROGRESS + is_rework=true
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'REJECTED',
            'notes' => 'Perbaiki null pointer pada service.',
        ])->assertStatus(200);

        $fresh = $task->fresh();
        $this->assertEquals(TaskStatus::IN_PROGRESS, $fresh->status);
        $this->assertTrue($fresh->is_rework);
        $this->assertDatabaseHas('task_review_logs', [
            'task_id' => $task->id,
            'review_type' => 'CODE_REVIEW',
            'result' => 'REJECTED',
            'notes' => 'Perbaiki null pointer pada service.',
        ]);

        // Re-submit to IN_REVIEW, pass CODE_REVIEW, then reject at QA_TESTING
        $task->refresh()->update(['status' => TaskStatus::IN_REVIEW, 'is_rework' => false]);

        $this->withJwt('TL')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Perbaikan OK.',
        ])->assertStatus(200);

        $this->withJwt('TESTER')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'REJECTED',
            'notes' => 'Validasi error 422 belum muncul.',
        ])->assertStatus(200);

        $fresh2 = $task->fresh();
        $this->assertEquals(TaskStatus::IN_PROGRESS, $fresh2->status);
        $this->assertTrue($fresh2->is_rework);

        // After returning to IN_REVIEW after QA rejection, QA_TESTING cannot run before CODE_REVIEW re-passes
        $task->refresh()->update(['status' => TaskStatus::IN_REVIEW]);
        $this->withJwt('TESTER')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'PASSED',
            'notes' => 'Coba lompat ulang',
        ])->assertStatus(422);
    }

    public function test_non_development_task_types_use_result_review_then_acceptance_review(): void
    {
        foreach ([TaskType::OPERATIONAL, TaskType::ADMINISTRATIVE, TaskType::OTHER] as $type) {
            $task = $this->createReleasedInReviewTask($type);

            // Wrong type CODE_REVIEW -> 422
            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'CODE_REVIEW',
                'result' => 'PASSED',
            ])->assertStatus(422);

            // Skipping RESULT_REVIEW -> 422
            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'ACCEPTANCE_REVIEW',
                'result' => 'PASSED',
            ])->assertStatus(422);

            // Reject at RESULT_REVIEW -> IN_PROGRESS + is_rework
            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'RESULT_REVIEW',
                'result' => 'REJECTED',
                'notes' => "Temuan hasil {$type->value}",
            ])->assertStatus(200);

            $this->assertEquals(TaskStatus::IN_PROGRESS, $task->fresh()->status);
            $this->assertTrue($task->fresh()->is_rework);

            // Return to IN_REVIEW, pass RESULT_REVIEW, then reject and pass ACCEPTANCE_REVIEW
            $task->refresh()->update(['status' => TaskStatus::IN_REVIEW, 'is_rework' => false]);

            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'RESULT_REVIEW',
                'result' => 'PASSED',
                'notes' => 'Hasil lengkap.',
            ])->assertStatus(200);

            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'ACCEPTANCE_REVIEW',
                'result' => 'REJECTED',
                'notes' => "Revisi penerimaan {$type->value}",
            ])->assertStatus(200);

            $this->assertEquals(TaskStatus::IN_PROGRESS, $task->fresh()->status);
            $this->assertTrue($task->fresh()->is_rework);

            $task->refresh()->update(['status' => TaskStatus::IN_REVIEW, 'is_rework' => false]);
            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'RESULT_REVIEW',
                'result' => 'PASSED',
            ])->assertStatus(200);
            $this->withJwt('PM')->postJson("/api/v1/tasks/{$task->id}/reviews", [
                'review_type' => 'ACCEPTANCE_REVIEW',
                'result' => 'PASSED',
                'notes' => 'Diterima.',
            ])->assertStatus(200);
        }
    }

    public function test_per_task_assigned_reviewer_and_tester_can_submit_their_assigned_stage(): void
    {
        $reviewerId = '01926df4-0005-7000-8000-000000000005'; // SPECIALIST (Fajri)
        $testerId = '01926df4-0003-7000-8000-000000000003';   // EMPLOYEE (Ariel)

        $task = $this->createReleasedInReviewTask(TaskType::DEVELOPMENT);

        // TL assigns per-task reviewer & tester
        $this->withJwt('TL')->patchJson("/api/v1/tasks/{$task->id}/assign", [
            'reviewer_id' => $reviewerId,
            'reviewer_name' => 'Muhamad Fajri',
            'tester_id' => $testerId,
            'tester_name' => 'Ariel',
        ])->assertStatus(200);

        // Unassigned EMPLOYEE (Ariel) cannot submit CODE_REVIEW -> 403
        $this->withJwt('EMPLOYEE')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
        ])->assertStatus(403);

        // Assigned reviewer (SPECIALIST Fajri) CAN submit CODE_REVIEW -> 200
        $this->withJwt('SPECIALIST')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'CODE_REVIEW',
            'result' => 'PASSED',
            'notes' => 'Reviewed by assigned task reviewer.',
        ])->assertStatus(200);

        // Reviewer cannot submit QA_TESTING (assigned to Ariel) -> 403
        $this->withJwt('SPECIALIST')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'PASSED',
        ])->assertStatus(403);

        // Assigned tester (EMPLOYEE Ariel) CAN submit QA_TESTING -> 200
        $this->withJwt('EMPLOYEE')->postJson("/api/v1/tasks/{$task->id}/reviews", [
            'review_type' => 'QA_TESTING',
            'result' => 'PASSED',
            'notes' => 'Tested by assigned task tester.',
        ])->assertStatus(200);
    }
}
