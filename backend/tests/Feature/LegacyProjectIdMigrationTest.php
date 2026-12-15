<?php

namespace Tests\Feature;

use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Models\Module;
use App\Models\Task;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class LegacyProjectIdMigrationTest extends TestCase
{
    use RefreshDatabase;

    private string $canonicalProjectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    public function test_migration_moves_legacy_proj_erp_01_modules_and_preserves_tasks_under_canonical_project(): void
    {
        // Seed canonical demo modules & 12 tasks
        $this->seed(DatabaseSeeder::class);

        // Simulate legacy PROJ-ERP-01 module left in database with 6 tasks (5 DONE, 1 TODO)
        $legacyModule = Module::create([
            'project_id' => 'PROJ-ERP-01',
            'code' => 'MOD-LEGACY-E4',
            'name' => 'Tasklist & Eksekusi Agile',
            'description' => 'Modul legacy yang tertinggal sebelum P-18',
        ]);

        for ($i = 1; $i <= 5; $i++) {
            Task::create([
                'module_id' => $legacyModule->id,
                'task_code' => "TSK-LEG-00{$i}",
                'title' => "Legacy Task Done {$i}",
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 4.0,
                'target_deadline' => now()->addDays(5),
                'status' => TaskStatus::DONE,
            ]);
        }

        Task::create([
            'module_id' => $legacyModule->id,
            'task_code' => 'TSK-LEG-006',
            'title' => 'Legacy Task Todo 6',
            'complexity_weight' => ComplexityWeight::LOW,
            'estimated_man_hours' => 2.0,
            'target_deadline' => now()->addDays(5),
            'status' => TaskStatus::TODO,
        ]);

        $this->assertEquals(1, DB::table('modules')->where('project_id', 'PROJ-ERP-01')->count());

        // Execute P-18 migration directly
        $migration = require database_path('migrations/2026_12_01_000001_migrate_legacy_project_ids_to_canonical.php');
        $migration->up();

        // Verify 0 legacy modules remain
        $this->assertEquals(0, DB::table('modules')->where('project_id', 'PROJ-ERP-01')->count());
        $this->assertEquals($this->canonicalProjectId, $legacyModule->fresh()->project_id);

        // Verify all 18 tasks (12 seeded + 6 migrated) appear in API-K04-02 and API-K04-01
        $tasksRes = $this->withJwt('PM')->getJson("/api/v1/projects/{$this->canonicalProjectId}/tasks");
        $tasksRes->assertStatus(200)
            ->assertJsonPath('meta.total', 18);

        $progressRes = $this->withJwt('PM')->getJson("/api/v1/projects/{$this->canonicalProjectId}/deliverable-progress");
        $progressRes->assertStatus(200)
            ->assertJsonPath('data.totalTasks', 17) // 18 total - 1 CANCELLED = 17 active
            ->assertJsonPath('data.cancelledTasks', 1)
            ->assertJsonPath('data.completedTasks', 8); // 3 seeded DONE + 5 migrated DONE
    }

    public function test_database_seeder_never_creates_legacy_project_ids(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertEquals(0, DB::table('modules')->whereIn('project_id', ['PROJ-ERP-01', 'PRJ-001'])->count());
        $this->assertGreaterThan(0, DB::table('modules')->where('project_id', $this->canonicalProjectId)->count());
    }
}
