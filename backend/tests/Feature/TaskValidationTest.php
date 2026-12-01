<?php

namespace Tests\Feature;

use App\Models\Module;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TaskValidationTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    private function fakeRegisteredD1(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}" => Http::response([
                'projectId' => $this->projectId,
                'projectName' => 'Test Project',
                'status' => 'REGISTERED',
                'createdAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);
    }

    public function test_estimated_man_hours_below_half_hour_is_rejected_with_422_and_half_hour_passes(): void
    {
        $this->fakeRegisteredD1();

        $module = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-VAL-01',
            'name' => 'Validation Module',
        ]);

        // 0.25 must be rejected with 422
        $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-VAL-025',
            'title' => 'Estimasi di bawah 0.5',
            'complexity_weight' => 'LOW',
            'estimated_man_hours' => 0.25,
            'target_deadline' => now()->addDays(2)->toDateString(),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['estimated_man_hours']);

        // 0.5 must succeed
        $ok = $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-VAL-050',
            'title' => 'Estimasi tepat 0.5',
            'complexity_weight' => 'LOW',
            'estimated_man_hours' => 0.5,
            'target_deadline' => now()->addDays(2)->toDateString(),
        ]);

        $ok->assertStatus(201);
        $this->assertEquals(0.5, (float) Task::find($ok->json('data.id'))->estimated_man_hours);
    }

    public function test_due_date_enforces_h_minus_1_rule_against_module_and_deliverable_target_without_mutation(): void
    {
        $this->fakeRegisteredD1();

        $targetDate = now()->addDays(5)->startOfDay();
        $hMinusOne = $targetDate->copy()->subDay();
        $hPlusOne = $targetDate->copy()->addDay();

        $module = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-H1-01',
            'name' => 'H-1 Module',
            'target_deadline' => $targetDate,
        ]);

        // H-0 (equal to target) -> 422
        $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-H0',
            'title' => 'Melanggar H-1 (H-0)',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 1.0,
            'target_deadline' => $targetDate->toDateString(),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['target_deadline']);

        // H+1 (after target) -> 422
        $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-HPLUS1',
            'title' => 'Melanggar H-1 (H+1)',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 1.0,
            'target_deadline' => $hPlusOne->toDateString(),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['target_deadline']);

        // Past due date -> 422
        $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-PAST',
            'title' => 'Tenggat masa lalu',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 1.0,
            'target_deadline' => now()->subDay()->toDateString(),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['target_deadline']);

        // Explicit deliverable_target_date violating H-1 -> 422
        $moduleNoTarget = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-H1-02',
            'name' => 'No Default Target Module',
        ]);

        $this->withJwt('PM')->postJson('/api/v1/tasks', [
            'module_id' => $moduleNoTarget->id,
            'task_code' => 'TSK-DELIV-FAIL',
            'title' => 'Melanggar deliverable_target_date',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 2.0,
            'target_deadline' => $targetDate->toDateString(),
            'deliverable_target_date' => $targetDate->toDateString(),
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['target_deadline']);

        // Exact H-1 -> 201 and stored unchanged
        $valid = $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-H1-OK',
            'title' => 'Tepat H-1',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 2.0,
            'target_deadline' => $hMinusOne->toDateString(),
        ]);

        $valid->assertStatus(201);
        $saved = Task::find($valid->json('data.id'));
        $this->assertEquals($hMinusOne->toDateString(), $saved->target_deadline->toDateString());
    }
}
