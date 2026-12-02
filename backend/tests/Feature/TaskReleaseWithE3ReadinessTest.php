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
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TaskReleaseWithE3ReadinessTest extends TestCase
{
    use RefreshDatabase;

    private function createDraftTask(string $projectId): Task
    {
        $module = Module::create([
            'project_id' => $projectId,
            'code' => 'MOD-E3-TEST',
            'name' => 'Modul Uji Integrasi E3',
        ]);

        $task = Task::create([
            'module_id' => $module->id,
            'task_code' => 'TSK-E3-' . rand(100, 999),
            'title' => 'Uji Rilis Tugas Dengan E3',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 6.0,
            'target_deadline' => now()->addDays(3),
            'status' => TaskStatus::TODO,
        ]);

        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::TECHNICAL_LEAD->value,
            'status' => ApprovalStatus::APPROVED,
        ]);
        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::PROJECT_MANAGER->value,
            'status' => ApprovalStatus::PENDING,
        ]);

        return $task;
    }

    public function test_task_releases_when_e3_ready_for_execution_is_true_even_with_pm_token(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
        $task = $this->createDraftTask($projectId);

        Http::fake([
            "*/projects/{$projectId}/execution-readiness" => Http::response([
                'projectId' => $projectId,
                'kickoffId' => '101',
                'momId' => '201',
                'status' => 'COMPLETED',
                'readyForExecution' => true,
            ], 200),
        ]);

        $response = $this->withJwt('PM')
            ->postJson("/api/v1/tasks/{$task->id}/approvals", [
                'status' => 'APPROVED',
                'notes' => 'Setuju rilis',
            ]);

        $response->assertStatus(200);
        $fresh = $task->fresh(['approvals']);
        $this->assertEquals(TaskStatus::TODO, $fresh->status);
        $this->assertEquals('RELEASED', $fresh->releaseState);

        Http::assertSent(function ($request) {
            return $request->hasHeader('Authorization')
                && str_starts_with((string) $request->header('Authorization')[0], 'Bearer ');
        });
    }

    public function test_task_release_is_blocked_with_422_when_e3_ready_for_execution_is_false(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234569';
        $task = $this->createDraftTask($projectId);

        Http::fake([
            "*/projects/{$projectId}/execution-readiness" => Http::response([
                'projectId' => $projectId,
                'kickoffId' => '102',
                'momId' => '202',
                'status' => 'IN_PROGRESS',
                'readyForExecution' => false,
            ], 200),
        ]);

        $response = $this->withJwt('PM')
            ->postJson("/api/v1/tasks/{$task->id}/approvals", [
                'status' => 'APPROVED',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['execution_readiness']);

        $fresh = $task->fresh(['approvals']);
        $this->assertEquals(TaskStatus::TODO, $fresh->status);
        $this->assertNotEquals('RELEASED', $fresh->releaseState);
    }

    public function test_task_release_returns_503_when_e3_is_unreachable(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
        $task = $this->createDraftTask($projectId);

        Http::fake(function () {
            throw new ConnectionException('Connection refused');
        });

        $response = $this->withJwt('PM')
            ->postJson("/api/v1/tasks/{$task->id}/approvals", [
                'status' => 'APPROVED',
            ]);

        $response->assertStatus(503);
        $fresh = $task->fresh(['approvals']);
        $this->assertEquals(TaskStatus::TODO, $fresh->status);
        $this->assertNotEquals('RELEASED', $fresh->releaseState);
    }

    public function test_task_release_returns_403_unverified_when_e3_returns_403_and_does_not_treat_as_not_ready(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
        $task = $this->createDraftTask($projectId);

        Http::fake([
            "*/projects/{$projectId}/execution-readiness" => Http::response([
                'code' => 'FORBIDDEN',
                'message' => 'Peran pengguna tidak memiliki hak akses.',
            ], 403),
        ]);

        $response = $this->withJwt('PM')
            ->postJson("/api/v1/tasks/{$task->id}/approvals", [
                'status' => 'APPROVED',
            ]);

        $response->assertStatus(403)
            ->assertJsonPath('code', 'E3_UNVERIFIED')
            ->assertJsonPath('verified', false);

        $this->assertNotEquals('RELEASED', $task->fresh(['approvals'])->releaseState);
    }
}
