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
use App\Models\TaskPmChecklist;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class TaskStatusMigrationTest extends TestCase
{
    use DatabaseMigrations;

    public function test_migration_maps_legacy_statuses_and_rolls_back_cleanly(): void
    {
        // Roll back back to before the 4-status migration to restore the legacy schema
        $steps = DB::table('migrations')->where('migration', '>=', '2026_11_01_000001')->count();
        Artisan::call('migrate:rollback', ['--step' => $steps]);

        $this->assertFalse(Schema::hasTable('task_pm_checklists'));
        $this->assertFalse(Schema::hasColumn('tasks', 'task_type'));

        $moduleId = (string) Str::uuid7();
        DB::table('modules')->insert([
            'id' => $moduleId,
            'project_id' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
            'code' => 'MOD-MIG-01',
            'name' => 'Migration Test Module',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $legacyIds = [];
        $legacyStatuses = ['DRAFT', 'RELEASED', 'DEVELOPMENT', 'CODE_REVIEW', 'TESTING', 'DONE'];

        foreach ($legacyStatuses as $idx => $status) {
            $id = (string) Str::uuid7();
            $legacyIds[$status] = $id;
            DB::table('tasks')->insert([
                'id' => $id,
                'module_id' => $moduleId,
                'task_code' => "TSK-MIG-{$idx}",
                'title' => "Legacy {$status} task",
                'complexity_weight' => 'MEDIUM',
                'estimated_man_hours' => 4.0,
                'target_deadline' => now()->addDays(2),
                'status' => $status,
                'is_pm_verified' => $status === 'DONE',
                'is_tl_signed' => $status === 'DONE',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if ($status !== 'DRAFT') {
                DB::table('task_approvals')->insert([
                    ['id' => (string) Str::uuid7(), 'task_id' => $id, 'role' => 'TECHNICAL_LEAD', 'status' => 'APPROVED', 'created_at' => now(), 'updated_at' => now()],
                    ['id' => (string) Str::uuid7(), 'task_id' => $id, 'role' => 'PROJECT_MANAGER', 'status' => 'APPROVED', 'created_at' => now(), 'updated_at' => now()],
                ]);
            }
        }

        // Migrate forward
        Artisan::call('migrate');

        $this->assertTrue(Schema::hasTable('task_pm_checklists'));
        $this->assertTrue(Schema::hasColumns('tasks', ['task_type', 'is_rework', 'started_at', 'completed_at']));

        $this->assertEquals(TaskStatus::TODO, Task::find($legacyIds['DRAFT'])->status);
        $this->assertEquals('DRAFT', Task::find($legacyIds['DRAFT'])->releaseState);

        $this->assertEquals(TaskStatus::TODO, Task::find($legacyIds['RELEASED'])->status);
        $this->assertEquals('RELEASED', Task::find($legacyIds['RELEASED'])->releaseState);

        $devTask = Task::find($legacyIds['DEVELOPMENT']);
        $this->assertEquals(TaskStatus::IN_PROGRESS, $devTask->status);
        $this->assertNotNull($devTask->started_at);

        $this->assertEquals(TaskStatus::IN_REVIEW, Task::find($legacyIds['CODE_REVIEW'])->status);
        $this->assertEquals(TaskStatus::IN_REVIEW, Task::find($legacyIds['TESTING'])->status);

        $doneTask = Task::find($legacyIds['DONE']);
        $this->assertEquals(TaskStatus::DONE, $doneTask->status);
        $this->assertNotNull($doneTask->completed_at);

        // Roll back again and verify inverse mapping
        $steps = DB::table('migrations')->where('migration', '>=', '2026_11_01_000001')->count();
        Artisan::call('migrate:rollback', ['--step' => $steps]);
        $this->assertFalse(Schema::hasTable('task_pm_checklists'));
        $this->assertEquals('DRAFT', DB::table('tasks')->where('id', $legacyIds['DRAFT'])->value('status'));
        $this->assertEquals('RELEASED', DB::table('tasks')->where('id', $legacyIds['RELEASED'])->value('status'));
        $this->assertEquals('DEVELOPMENT', DB::table('tasks')->where('id', $legacyIds['DEVELOPMENT'])->value('status'));
        $this->assertEquals('CODE_REVIEW', DB::table('tasks')->where('id', $legacyIds['CODE_REVIEW'])->value('status'));
        $this->assertEquals('DONE', DB::table('tasks')->where('id', $legacyIds['DONE'])->value('status'));

        // Re-migrate forward so database stays up-to-date for subsequent tests
        Artisan::call('migrate');
    }

    public function test_pm_checklist_creates_three_sub_items_and_enforces_all_checked(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
        $module = Module::create([
            'project_id' => $projectId,
            'code' => 'MOD-CHK-01',
            'name' => 'Checklist Module',
        ]);

        Http::fake([
            "*/projects/{$projectId}" => Http::response([
                'projectId' => $projectId,
                'projectName' => 'Test Project',
                'status' => 'REGISTERED',
                'createdAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);

        $res = $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-CHK-01',
            'title' => 'Task With PM Checklist',
            'task_type' => TaskType::OPERATIONAL->value,
            'complexity_weight' => ComplexityWeight::MEDIUM->value,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(2)->toIso8601String(),
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.status', 'TODO')
            ->assertJsonPath('data.releaseState', 'DRAFT')
            ->assertJsonPath('data.task_type', 'OPERATIONAL');

        $taskId = $res->json('data.id');
        $this->assertCount(3, TaskPmChecklist::where('task_id', $taskId)->get());

        // Move task to IN_REVIEW after approval
        TaskApproval::where('task_id', $taskId)->update(['status' => ApprovalStatus::APPROVED]);
        Task::where('id', $taskId)->update(['status' => TaskStatus::IN_REVIEW]);

        // Unchecked sub-item must be rejected with 422
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$taskId}/pm-verify", [
            'checklist' => [
                'DELIVERABLE_MATCHES_SCOPE' => true,
                'REVIEW_AND_TEST_PASSED' => false,
                'DOCUMENTATION_AND_HANDOVER_READY' => true,
            ],
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['checklist']);

        // All 3 checked succeeds
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$taskId}/pm-verify", [
            'checklist' => [
                'DELIVERABLE_MATCHES_SCOPE' => true,
                'REVIEW_AND_TEST_PASSED' => true,
                'DOCUMENTATION_AND_HANDOVER_READY' => true,
            ],
        ])->assertStatus(200);

        $this->assertEquals(3, TaskPmChecklist::where('task_id', $taskId)->where('is_checked', true)->count());
    }
}
