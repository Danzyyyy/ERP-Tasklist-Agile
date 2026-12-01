<?php

namespace Tests\Feature;

use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Models\Module;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DownstreamContractTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    public function test_api_k04_01_deliverable_progress_matches_v15_contract_and_example_schema(): void
    {
        $mod1 = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-A',
            'name' => 'Module Alpha',
        ]);
        $mod2 = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-B',
            'name' => 'Module Beta',
        ]);

        Task::create([
            'module_id' => $mod1->id,
            'task_code' => 'TSK-D1',
            'title' => 'Done Task',
            'task_type' => TaskType::DEVELOPMENT,
            'complexity_weight' => ComplexityWeight::HIGH,
            'estimated_man_hours' => 10.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::DONE,
        ]);

        Task::create([
            'module_id' => $mod1->id,
            'task_code' => 'TSK-P1',
            'title' => 'In Progress Task',
            'task_type' => TaskType::DEVELOPMENT,
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 30.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::IN_PROGRESS,
        ]);

        // Cancelled task must NOT count in totalTasks or totalEstimatedManHours denominator
        Task::create([
            'module_id' => $mod2->id,
            'task_code' => 'TSK-C1',
            'title' => 'Cancelled Task',
            'task_type' => TaskType::OPERATIONAL,
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 100.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::CANCELLED,
        ]);

        $response = $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/deliverable-progress");
        $response->assertStatus(200);

        $json = $response->json();
        $example = json_decode(
            file_get_contents(base_path('../docs/api/examples/api-k04-01-deliverable-progress.json')),
            true
        );

        // Validate top-level envelope and data keys match example schema
        $this->assertEquals(array_keys($example), array_keys($json));
        $this->assertEquals(array_keys($example['data']), array_keys($json['data']));
        $this->assertEquals(
            array_keys($example['data']['moduleBreakdown'][0]),
            array_keys($json['data']['moduleBreakdown'][0])
        );

        // Legacy fields must be absent
        $this->assertArrayNotHasKey('actualManHoursSpent', $json['data']);
        $this->assertArrayNotHasKey('tasksAtRiskOrOverdue', $json['data']);
        $this->assertArrayNotHasKey('calculatedAt', $json['data']);

        // Formula & counts check
        $this->assertEquals(2, $json['data']['totalTasks']);
        $this->assertEquals(1, $json['data']['completedTasks']);
        $this->assertEquals(1, $json['data']['cancelledTasks']);
        $this->assertEquals(40.0, $json['data']['totalEstimatedManHours']);
        $this->assertEquals(10.0, $json['data']['completedManHours']);
        $this->assertEquals(25.0, $json['data']['progressPercentage']);
        $this->assertCount(2, $json['data']['moduleBreakdown']);
    }

    public function test_api_k04_01_divide_by_zero_guard_when_only_cancelled_or_empty(): void
    {
        $emptyProjectId = '01924b1e-7f32-7a81-9b12-45e8a1234999';
        $mod = Module::create([
            'project_id' => $emptyProjectId,
            'code' => 'MOD-ZERO',
            'name' => 'Only Cancelled Module',
        ]);

        Task::create([
            'module_id' => $mod->id,
            'task_code' => 'TSK-ZERO-C',
            'title' => 'Cancelled Only',
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 5.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::CANCELLED,
        ]);

        $response = $this->withJwt('TL')->getJson("/api/v1/projects/{$emptyProjectId}/deliverable-progress");
        $response->assertStatus(200)
            ->assertJsonPath('data.totalTasks', 0)
            ->assertJsonPath('data.cancelledTasks', 1)
            ->assertJsonPath('data.progressPercentage', 0);
    }

    public function test_api_k04_02_project_tasks_matches_v15_contract_and_example_schema_with_filters(): void
    {
        $mod = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-D4',
            'name' => 'Module For D4',
        ]);

        Task::create([
            'module_id' => $mod->id,
            'task_code' => 'TSK-K04-1',
            'title' => 'Task One',
            'task_type' => TaskType::DEVELOPMENT,
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::TODO,
        ]);

        Task::create([
            'module_id' => $mod->id,
            'task_code' => 'TSK-K04-2',
            'title' => 'Task Two',
            'task_type' => TaskType::ADMINISTRATIVE,
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 2.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::IN_PROGRESS,
        ]);

        $response = $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/tasks");
        $response->assertStatus(200);

        $json = $response->json();
        $example = json_decode(
            file_get_contents(base_path('../docs/api/examples/api-k04-02-project-tasks.json')),
            true
        );

        $this->assertEquals(array_keys($example), array_keys($json));
        $this->assertEquals(array_keys($example['meta']), array_keys($json['meta']));
        $this->assertCount(2, $json['data']);

        // Every field in the contract must be present (nullable keys present as null)
        $this->assertEquals(array_keys($example['data'][0]), array_keys($json['data'][0]));
        $this->assertArrayHasKey('featureId', $json['data'][0]);
        $this->assertNull($json['data'][0]['featureId']);

        // Filter by status & taskType
        $filtered = $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/tasks?status=IN_PROGRESS&taskType=ADMINISTRATIVE");
        $filtered->assertStatus(200)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.taskCode', 'TSK-K04-2')
            ->assertJsonPath('data.0.taskType', 'ADMINISTRATIVE');
    }
}
