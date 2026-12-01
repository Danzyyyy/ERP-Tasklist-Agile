<?php

namespace Tests\Feature;

use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Models\Module;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WeeklyRolloverAndChangeLogTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
    private Module $module;

    protected function setUp(): void
    {
        parent::setUp();

        $this->module = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-ROLL-01',
            'name' => 'Rollover Module',
        ]);
    }

    public function test_only_project_manager_can_execute_rollover_and_active_change(): void
    {
        $task = Task::create([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-PM-ONLY',
            'title' => 'Task PM Gate',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::IN_PROGRESS,
        ]);

        // TL and EMPLOYEE must get 403
        $this->withJwt('TL')->postJson("/api/v1/projects/{$this->projectId}/weekly-rollover", [
            'target_cycle_label' => 'Week-02',
            'task_id' => $task->id,
            'action' => 'ROLLOVER',
        ])->assertStatus(403);

        $this->withJwt('EMPLOYEE')->patchJson("/api/v1/tasks/{$task->id}/active-change", [
            'mom_reference_id' => 'MOM-D3-001',
            'reason' => 'Perubahan scope',
            'title' => 'Updated',
        ])->assertStatus(403);
    }

    public function test_weekly_rollover_supports_single_and_batch_and_rolls_back_on_error(): void
    {
        $t1 = Task::create([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-ROLL-1',
            'title' => 'Task Rollover',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 6.0,
            'target_deadline' => now()->addDays(2),
            'status' => TaskStatus::IN_PROGRESS,
            'assignee_id' => '01926df4-0003-7000-8000-000000000003',
            'assignee_name' => 'Ariel',
        ]);

        $t2 = Task::create([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-BACKLOG-2',
            'title' => 'Task Return To Backlog',
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 3.0,
            'target_deadline' => now()->addDays(3),
            'status' => TaskStatus::IN_PROGRESS,
            'assignee_id' => '01926df4-0003-7000-8000-000000000003',
            'assignee_name' => 'Ariel',
        ]);

        $doneTask = Task::create([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-DONE-FAIL',
            'title' => 'Already Done',
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 2.0,
            'target_deadline' => now()->addDays(1),
            'status' => TaskStatus::DONE,
        ]);

        // Batch containing DONE task must roll back atomically (t1 rollover_count stays 0)
        $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/weekly-rollover", [
            'target_cycle_label' => '2026-W49',
            'decisions' => [
                ['task_id' => $t1->id, 'action' => 'ROLLOVER'],
                ['task_id' => $doneTask->id, 'action' => 'ROLLOVER'],
            ],
        ])->assertStatus(422);

        $this->assertEquals(0, $t1->fresh()->rollover_count);

        // Batch ROLLOVER + RETURN_TO_BACKLOG succeeds
        $res = $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/weekly-rollover", [
            'target_cycle_label' => '2026-W49',
            'decisions' => [
                [
                    'task_id' => $t1->id,
                    'action' => 'ROLLOVER',
                    'reason' => 'Lanjut ke minggu depan.',
                ],
                [
                    'task_id' => $t2->id,
                    'action' => 'RETURN_TO_BACKLOG',
                    'reason' => 'Prioritas diturunkan.',
                ],
            ],
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('data.processedCount', 2);

        $this->assertEquals(1, $t1->fresh()->rollover_count);
        $this->assertNotNull($t1->fresh()->weekly_cycle_id);

        $t2Fresh = $t2->fresh();
        $this->assertNull($t2Fresh->weekly_cycle_id);
        $this->assertEquals(TaskStatus::TODO, $t2Fresh->status);
        $this->assertNull($t2Fresh->assignee_id);

        // Single-task shorthand also works
        $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/weekly-rollover", [
            'target_cycle_label' => '2026-W50',
            'task_id' => $t1->id,
            'action' => 'ROLLOVER',
        ])->assertStatus(200);

        $this->assertEquals(2, $t1->fresh()->rollover_count);
    }

    public function test_active_change_requires_mom_reference_and_logs_old_vs_new_values(): void
    {
        $task = Task::create([
            'module_id' => $this->module->id,
            'task_code' => 'TSK-MOM-01',
            'title' => 'Judul Awal Tugas',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 5.0,
            'target_deadline' => now()->addDays(4),
            'status' => TaskStatus::IN_PROGRESS,
        ]);

        // Missing mom_reference_id -> 422
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/active-change", [
            'reason' => 'Ubah estimasi karena tambahan endpoint',
            'estimated_man_hours' => 8.0,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['mom_reference_id']);

        // Missing reason -> 422
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/active-change", [
            'mom_reference_id' => 'MOM-D3-2026-1201',
            'estimated_man_hours' => 8.0,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['reason']);

        // Valid change -> 200 and stores old vs new values
        $res = $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/active-change", [
            'mom_reference_id' => 'MOM-D3-2026-1201',
            'reason' => 'Penyesuaian scope sesuai hasil rapat D-3',
            'title' => 'Judul Revisi MoM',
            'estimated_man_hours' => 8.5,
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('data.task.title', 'Judul Revisi MoM')
            ->assertJsonPath('data.changeLog.mom_reference_id', 'MOM-D3-2026-1201');

        $logsRes = $this->withJwt('TL')->getJson("/api/v1/tasks/{$task->id}/change-logs");
        $logsRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.old_values.title', 'Judul Awal Tugas')
            ->assertJsonPath('data.0.new_values.title', 'Judul Revisi MoM')
            ->assertJsonPath('data.0.mom_reference_id', 'MOM-D3-2026-1201');

        // Cancellation via active-change sets CANCELLED and records CANCELLED action_type
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/active-change", [
            'mom_reference_id' => 'MOM-D3-2026-1202',
            'reason' => 'Fitur dibatalkan oleh klien',
            'status' => 'CANCELLED',
        ])->assertStatus(200)
            ->assertJsonPath('data.task.status', 'CANCELLED')
            ->assertJsonPath('data.changeLog.action_type', 'CANCELLED');
    }
}
