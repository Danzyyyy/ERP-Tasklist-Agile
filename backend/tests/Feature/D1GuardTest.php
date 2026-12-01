<?php

namespace Tests\Feature;

use App\Models\Module;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class D1GuardTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    public function test_unreachable_d1_returns_503_upstream_unavailable_on_module_feature_task_and_guard(): void
    {
        $module = Module::create([
            'project_id' => $this->projectId,
            'code' => 'MOD-GUARD-01',
            'name' => 'Module Guard Test',
        ]);

        Http::fake(function () {
            throw new ConnectionException('Connection refused');
        });

        $this->withJwt('TL')->postJson('/api/v1/modules', [
            'project_id' => $this->projectId,
            'code' => 'MOD-NEW',
            'name' => 'New Module',
        ])->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->postJson("/api/v1/modules/{$module->id}/features", [
            'code' => 'FTR-NEW',
            'name' => 'New Feature',
        ])->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->postJson('/api/v1/tasks', [
            'module_id' => $module->id,
            'task_code' => 'TSK-GUARD-01',
            'title' => 'Guard Task',
            'complexity_weight' => 'MEDIUM',
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(2)->toIso8601String(),
        ])->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/guard")
            ->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE')
            ->assertJsonPath('allowed', false);
    }

    public function test_registered_project_from_d1_direct_json_allows_module_and_task_creation(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}" => Http::response([
                'projectId' => $this->projectId,
                'canonicalCode' => '202601',
                'projectName' => 'Modernisasi Gedung Operasional',
                'status' => 'REGISTERED',
                'createdAt' => '2026-10-01T09:00:00+07:00',
                'updatedAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);

        $moduleResponse = $this->withJwt('TL')->postJson('/api/v1/modules', [
            'project_id' => $this->projectId,
            'code' => 'MOD-REG-01',
            'name' => 'Registered Module',
        ]);

        $moduleResponse->assertStatus(201);
        $moduleId = $moduleResponse->json('data.id');

        $this->withJwt('PM')->postJson('/api/v1/tasks', [
            'module_id' => $moduleId,
            'task_code' => 'TSK-REG-01',
            'title' => 'Registered Task',
            'complexity_weight' => 'LOW',
            'estimated_man_hours' => 2.0,
            'target_deadline' => now()->addDays(2)->toIso8601String(),
        ])->assertStatus(201);
    }

    public function test_non_registered_project_status_is_rejected_with_422(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}" => Http::response([
                'projectId' => $this->projectId,
                'projectName' => 'Proyek Belum Registered',
                'status' => 'UNDER_REVIEW',
                'createdAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);

        $this->withJwt('TL')->postJson('/api/v1/modules', [
            'project_id' => $this->projectId,
            'code' => 'MOD-UNREG-01',
            'name' => 'Unregistered Module',
        ])->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'PROJECT_NOT_REGISTERED');
    }

    public function test_not_found_project_in_d1_is_rejected_with_422(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}" => Http::response([
                'code' => 'PROJECT_NOT_FOUND',
                'message' => 'Data proyek tidak ditemukan di sistem intake',
            ], 404),
        ]);

        $this->withJwt('TL')->postJson('/api/v1/modules', [
            'project_id' => $this->projectId,
            'code' => 'MOD-404-01',
            'name' => 'Not Found Module',
        ])->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'PROJECT_NOT_REGISTERED');
    }
}
