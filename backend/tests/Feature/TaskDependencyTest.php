<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\UserRole;
use App\Models\Module;
use App\Models\Task;
use App\Models\TaskApproval;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaskDependencyTest extends TestCase
{
    use RefreshDatabase;

    private Module $module;

    protected function setUp(): void
    {
        parent::setUp();

        $this->module = Module::create([
            'project_id' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
            'code' => 'MOD-DEP-01',
            'name' => 'Dependency Module',
        ]);
    }

    private function createReleasedTask(string $code, TaskStatus $status = TaskStatus::TODO): Task
    {
        $task = Task::create([
            'module_id' => $this->module->id,
            'task_code' => $code,
            'title' => "Task {$code}",
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(3),
            'status' => $status,
            'assignee_id' => '01926df4-0003-7000-8000-000000000003',
            'assignee_name' => 'Ariel',
        ]);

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

    public function test_dependency_crud_and_authorization(): void
    {
        $taskA = $this->createReleasedTask('TSK-DEP-A');
        $taskB = $this->createReleasedTask('TSK-DEP-B');

        // EMPLOYEE cannot create dependency -> 403
        $this->withJwt('EMPLOYEE')->postJson("/api/v1/tasks/{$taskA->id}/dependencies", [
            'prerequisite_task_id' => $taskB->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(403);

        // TL creates dependency -> 201
        $create = $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskA->id}/dependencies", [
            'prerequisite_task_id' => $taskB->id,
            'dependency_type' => 'HARD_BLOCK',
        ]);
        $create->assertStatus(201);
        $depId = $create->json('data.id');

        // List dependencies -> 200
        $this->withJwt('EMPLOYEE')->getJson("/api/v1/tasks/{$taskA->id}/dependencies")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        // Delete dependency -> 200
        $this->withJwt('PM')->deleteJson("/api/v1/tasks/{$taskA->id}/dependencies/{$depId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('task_dependencies', ['id' => $depId]);
    }

    public function test_circular_and_self_dependency_are_rejected_with_422(): void
    {
        $taskA = $this->createReleasedTask('TSK-CYC-A');
        $taskB = $this->createReleasedTask('TSK-CYC-B');
        $taskC = $this->createReleasedTask('TSK-CYC-C');

        // Self-dependency -> 422
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskA->id}/dependencies", [
            'prerequisite_task_id' => $taskA->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['prerequisite_task_id']);

        // A depends on B, B depends on C
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskA->id}/dependencies", [
            'prerequisite_task_id' => $taskB->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(201);

        $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskB->id}/dependencies", [
            'prerequisite_task_id' => $taskC->id,
            'dependency_type' => 'WARNING',
        ])->assertStatus(201);

        // Direct cycle B -> A -> 422
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskB->id}/dependencies", [
            'prerequisite_task_id' => $taskA->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['prerequisite_task_id']);

        // Transitive cycle C -> A -> 422
        $this->withJwt('TL')->postJson("/api/v1/tasks/{$taskC->id}/dependencies", [
            'prerequisite_task_id' => $taskA->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['prerequisite_task_id']);
    }

    public function test_hard_block_blocks_in_progress_until_prerequisite_is_done(): void
    {
        $prereq = $this->createReleasedTask('TSK-HB-PRE', TaskStatus::IN_PROGRESS);
        $target = $this->createReleasedTask('TSK-HB-MAIN', TaskStatus::TODO);

        $this->withJwt('TL')->postJson("/api/v1/tasks/{$target->id}/dependencies", [
            'prerequisite_task_id' => $prereq->id,
            'dependency_type' => 'HARD_BLOCK',
        ])->assertStatus(201);

        // Blocked while prerequisite is IN_PROGRESS
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$target->id}/status", [
            'status' => 'IN_PROGRESS',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['dependencies']);

        // Allowed once prerequisite is DONE
        $prereq->update(['status' => TaskStatus::DONE]);

        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$target->id}/status", [
            'status' => 'IN_PROGRESS',
        ])->assertStatus(200)
            ->assertJsonPath('data.status', 'IN_PROGRESS');
    }

    public function test_warning_dependency_requires_confirmation_then_allows_transition(): void
    {
        $prereq = $this->createReleasedTask('TSK-WARN-PRE', TaskStatus::TODO);
        $target = $this->createReleasedTask('TSK-WARN-MAIN', TaskStatus::TODO);

        $this->withJwt('PM')->postJson("/api/v1/tasks/{$target->id}/dependencies", [
            'prerequisite_task_id' => $prereq->id,
            'dependency_type' => 'WARNING',
        ])->assertStatus(201);

        // Without confirm_warnings -> 409 requiring confirmation
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$target->id}/status", [
            'status' => 'IN_PROGRESS',
        ])->assertStatus(409)
            ->assertJsonPath('code', 'DEPENDENCY_WARNING_CONFIRMATION_REQUIRED')
            ->assertJsonPath('requiresConfirmation', true);

        // With confirm_warnings: true -> 200
        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$target->id}/status", [
            'status' => 'IN_PROGRESS',
            'confirm_warnings' => true,
        ])->assertStatus(200)
            ->assertJsonPath('data.status', 'IN_PROGRESS');
    }
}
