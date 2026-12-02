<?php

namespace Tests\Feature;

use App\Models\Module;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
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
            ->assertJsonPath('data.seededCount', 3);

        $this->assertEquals(3, Module::where('project_id', $this->projectId)->count());
        $this->assertDatabaseHas('modules', [
            'project_id' => $this->projectId,
            'baseline_id' => '301',
            'baseline_item_id' => '01924b1e-7f32-7b01-8c01-111111111111',
            'baseline_item_type' => 'SCOPE',
            'name' => 'Modul Registrasi & Rekam Medis Pasien',
        ]);
        $this->assertDatabaseHas('modules', [
            'project_id' => $this->projectId,
            'baseline_id' => '301',
            'baseline_item_id' => '01924b1e-7f32-7b01-8c01-333333333333',
            'baseline_item_type' => 'TIMELINE',
        ]);

        // Second seed is idempotent (still 3 modules)
        $this->withJwt('TL')->postJson("/api/v1/projects/{$this->projectId}/modules/seed-from-baseline")
            ->assertStatus(201)
            ->assertJsonPath('data.seededCount', 3);

        $this->assertEquals(3, Module::where('project_id', $this->projectId)->count());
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
