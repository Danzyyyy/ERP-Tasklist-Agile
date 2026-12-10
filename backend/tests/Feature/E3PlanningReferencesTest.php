<?php

namespace Tests\Feature;

use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Models\Module;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class E3PlanningReferencesTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    public function test_seed_from_baseline_creates_modules_from_e3_baseline_items_idempotently(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}/planning-references" => Http::response([
                'projectId' => $this->projectId,
                'baselineId' => '301',
                'baselineVersion' => 1,
                'approvedAt' => '2026-10-14T10:00:00+07:00',
                'planId' => '401',
                'baselineItems' => [
                    [
                        'baselineItemId' => '01924b1e-7f32-7b01-8c01-111111111111',
                        'name' => 'Modul Registrasi & Rekam Medis Pasien',
                        'type' => 'SCOPE',
                    ],
                    [
                        'baselineItemId' => '01924b1e-7f32-7b01-8c01-222222222222',
                        'name' => 'Integrasi Modul Farmasi & Kasir',
                        'type' => 'SCOPE',
                    ],
                    [
                        'baselineItemId' => '01924b1e-7f32-7b01-8c01-333333333333',
                        'name' => 'Fase Desain & Persiapan Lingkungan',
                        'type' => 'TIMELINE',
                    ],
                ],
                'targetProgress' => [
                    ['date' => '2026-10-20', 'progress' => 15],
                ],
            ], 200),
        ]);

        // First seed
        $res = $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline");
        $res->assertStatus(201)
            ->assertJsonPath('data.baselineId', '301')
            ->assertJsonPath('data.baselineVersion', 1)
            ->assertJsonPath('data.seededCount', 3)
            ->assertJsonPath('data.modules.0.baselineVersion', 1)
            ->assertJsonPath('data.orphanedModules', []);

        $this->assertEquals(3, Module::where('project_id', $this->projectId)->count());
        $this->assertDatabaseHas('modules', [
            'project_id' => $this->projectId,
            'baseline_id' => '301',
            'baseline_version' => 1,
            'baseline_item_id' => '01924b1e-7f32-7b01-8c01-111111111111',
            'baseline_item_type' => 'SCOPE',
            'name' => 'Modul Registrasi & Rekam Medis Pasien',
        ]);
        $this->assertDatabaseHas('modules', [
            'project_id' => $this->projectId,
            'baseline_id' => '301',
            'baseline_version' => 1,
            'baseline_item_id' => '01924b1e-7f32-7b01-8c01-333333333333',
            'baseline_item_type' => 'TIMELINE',
        ]);

        // Second seed is idempotent (still 3 modules)
        $this->withJwt('TL')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline")
            ->assertStatus(201)
            ->assertJsonPath('data.seededCount', 3)
            ->assertJsonPath('data.orphanedModules', []);

        $this->assertEquals(3, Module::where('project_id', $this->projectId)->count());
    }

    public function test_reseed_v1_to_v2_updates_remaining_modules_preserves_tasks_and_reports_orphaned_modules(): void
    {
        // Seed v1 with 3 items
        Http::fake([
            "*/projects/{$this->projectId}/planning-references" => Http::sequence()
                ->push([
                    'projectId' => $this->projectId,
                    'baselineId' => '301',
                    'baselineVersion' => 1,
                    'baselineItems' => [
                        [
                            'baselineItemId' => '01924b1e-7f32-7b01-8c01-111111111111',
                            'name' => 'Modul Registrasi Pasien v1',
                            'description' => 'Deskripsi awal v1',
                            'type' => 'SCOPE',
                        ],
                        [
                            'baselineItemId' => '01924b1e-7f32-7b01-8c01-222222222222',
                            'name' => 'Integrasi Farmasi & Kasir',
                            'description' => 'Deskripsi farmasi v1',
                            'type' => 'SCOPE',
                        ],
                        [
                            'baselineItemId' => '01924b1e-7f32-7b01-8c01-333333333333',
                            'name' => 'Fase Desain Awal (Akan Dihapus di v2)',
                            'description' => 'Item yang akan dihapus pada revisi v2',
                            'type' => 'TIMELINE',
                        ],
                    ],
                ], 200)
                ->push([
                    'projectId' => $this->projectId,
                    'baselineId' => '301',
                    'baselineVersion' => 2,
                    'baselineItems' => [
                        [
                            'baselineItemId' => '01924b1e-7f32-7b01-8c01-111111111111',
                            'name' => 'Modul Registrasi Pasien v2 (Direvisi)',
                            'description' => 'Deskripsi diperbarui pada baseline v2',
                            'type' => 'SCOPE',
                        ],
                        [
                            'baselineItemId' => '01924b1e-7f32-7b01-8c01-222222222222',
                            'name' => 'Integrasi Farmasi & Kasir',
                            'description' => 'Deskripsi farmasi v1',
                            'type' => 'SCOPE',
                        ],
                    ],
                ], 200),
        ]);

        // 1. Seed v1
        $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline")
            ->assertStatus(201)
            ->assertJsonPath('data.baselineVersion', 1)
            ->assertJsonPath('data.seededCount', 3);

        $mod1 = Module::where('baseline_item_id', '01924b1e-7f32-7b01-8c01-111111111111')->firstOrFail();
        $mod3 = Module::where('baseline_item_id', '01924b1e-7f32-7b01-8c01-333333333333')->firstOrFail();

        $this->assertEquals('BL-301-111111', $mod1->code);
        $this->assertEquals('BL-301-333333', $mod3->code);

        // Attach tasks to both surviving module and soon-to-be-orphaned module
        $taskOnMod1 = Task::create([
            'module_id' => $mod1->id,
            'task_code' => 'TSK-BL-001',
            'title' => 'Task pada modul bertahan',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(5),
            'status' => TaskStatus::IN_PROGRESS,
        ]);

        $taskOnMod3 = Task::create([
            'module_id' => $mod3->id,
            'task_code' => 'TSK-BL-003',
            'title' => 'Task pada modul yatim',
            'complexity_weight' => ComplexityWeight::HIGH,
            'estimated_man_hours' => 6.0,
            'target_deadline' => now()->addDays(5),
            'status' => TaskStatus::IN_REVIEW,
        ]);

        Log::spy();

        // 2. Seed v2 (mod1 updated, mod3 removed from baseline)
        $resV2 = $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline");
        $resV2->assertStatus(201)
            ->assertJsonPath('data.baselineId', '301')
            ->assertJsonPath('data.baselineVersion', 2)
            ->assertJsonPath('data.seededCount', 2)
            ->assertJsonPath('data.modules.0.code', 'BL-301-111111')
            ->assertJsonPath('data.modules.0.baselineVersion', 2)
            ->assertJsonPath('data.modules.1.code', 'BL-301-222222')
            ->assertJsonPath('data.modules.1.baselineVersion', 2)
            ->assertJsonCount(1, 'data.orphanedModules')
            ->assertJsonPath('data.orphanedModules.0.code', 'BL-301-333333')
            ->assertJsonPath('data.orphanedModules.0.lastBaselineVersion', 1)
            ->assertJsonPath('data.orphanedModules.0.taskCount', 1);

        // Verify surviving module updated in-place with same code & new version
        $mod1Fresh = $mod1->fresh();
        $this->assertEquals('BL-301-111111', $mod1Fresh->code);
        $this->assertEquals(2, $mod1Fresh->baseline_version);
        $this->assertEquals('Modul Registrasi Pasien v2 (Direvisi)', $mod1Fresh->name);
        $this->assertEquals('Deskripsi diperbarui pada baseline v2', $mod1Fresh->description);

        // Verify orphaned module NOT deleted and retains last baseline_version = 1
        $mod3Fresh = $mod3->fresh();
        $this->assertNotNull($mod3Fresh);
        $this->assertEquals(1, $mod3Fresh->baseline_version);
        $this->assertEquals(3, Module::where('project_id', $this->projectId)->count());

        // Verify tasks in BOTH modules were untouched
        $this->assertEquals(TaskStatus::IN_PROGRESS, $taskOnMod1->fresh()->status);
        $this->assertEquals(TaskStatus::IN_REVIEW, $taskOnMod3->fresh()->status);

        Log::shouldHaveReceived('warning')->atLeast()->once();
    }

    public function test_seed_from_baseline_fails_closed_503_when_e3_is_unreachable(): void
    {
        Http::fake(function () {
            throw new ConnectionException('Connection refused');
        });

        $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline")
            ->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/planning-references")
            ->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');
    }

    public function test_seed_from_baseline_returns_422_when_no_approved_baseline_exists(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}/planning-references" => Http::response([
                'projectId' => $this->projectId,
                'baselineId' => null,
                'baselineItems' => [],
            ], 200),
        ]);

        $this->withJwt('PM')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline")
            ->assertStatus(422)
            ->assertJsonPath('code', 'BASELINE_NOT_APPROVED');
    }
}
