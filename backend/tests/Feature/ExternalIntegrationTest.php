<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExternalIntegrationTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test POST /api/v1/auth/login via Modul F-1 integration.
     */
    public function test_auth_login_with_f1_payload_or_fallback(): void
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'emailOrUsername' => 'tl@anaheim.id',
            'password' => 'Rahasia#2026',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'data' => [
                    'accessToken',
                    'tokenType',
                    'account' => [
                        'accountId',
                        'name',
                        'email',
                        'roleCode',
                    ],
                ],
            ]);
    }

    /**
     * Test GET /api/v1/identity/accounts/{accountId} and Indonesian alias.
     */
    public function test_get_f1_identity_endpoint(): void
    {
        $accountId = '01929b4a-6e2a-7b3f-8c71-0ab4e3d9f2a1';

        // English path
        $responseEn = $this->withJwt('TL')
            ->getJson("/api/v1/identity/accounts/{$accountId}");

        $responseEn->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'data' => ['accountId', 'name', 'roleCode'],
            ]);

        // Indonesian alias path
        $responseId = $this->withJwt('TL')
            ->getJson("/api/v1/identitas/akun/{$accountId}");

        $responseId->assertStatus(200)
            ->assertJsonPath('status', 'success');
    }

    /**
     * Test GET /api/v1/accounts/{accountId}/role and Indonesian alias.
     */
    public function test_get_f1_role_endpoint(): void
    {
        $accountId = '01929b4a-6e2a-7b3f-8c71-0ab4e3d9f2a1';

        // English path
        $responseEn = $this->withJwt('TL')
            ->getJson("/api/v1/accounts/{$accountId}/role");

        $responseEn->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'data' => ['accountId', 'roleCode', 'status'],
            ]);

        // Indonesian alias path
        $responseId = $this->withJwt('TL')
            ->getJson("/api/v1/akun/{$accountId}/peran");

        $responseId->assertStatus(200)
            ->assertJsonPath('status', 'success');
    }

    /**
     * Test GET /api/v1/projects/{projectId}/execution-readiness (Modul E-3 Prioritas Utama P6).
     */
    public function test_get_e3_execution_readiness_endpoint(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

        Http::fake([
            "*/projects/{$projectId}/execution-readiness" => Http::response([
                'projectId' => $projectId,
                'kickoffId' => '101',
                'momId' => '201',
                'status' => 'COMPLETED',
                'readyForExecution' => true,
            ], 200),
        ]);

        $response = $this->withJwt('TL')
            ->getJson("/api/v1/projects/{$projectId}/execution-readiness");

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('projectId', $projectId)
            ->assertJsonStructure([
                'status',
                'projectId',
                'data' => [
                    'projectId',
                    'readyForExecution',
                ],
            ]);
    }

    /**
     * Test GET /api/v1/projects/{projectId} and /guard (Modul D-1 Intake).
     */
    public function test_get_d1_project_intake_and_guard_endpoint(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

        Http::fake([
            "*/projects/{$projectId}" => Http::response([
                'projectId' => $projectId,
                'canonicalCode' => '202601',
                'projectName' => 'Modernisasi Gedung Operasional',
                'status' => 'REGISTERED',
                'createdAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);

        // 1. Project Details
        $response = $this->withJwt('TL')
            ->getJson("/api/v1/projects/{$projectId}");

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'projectId',
                'data' => ['projectId', 'status'],
            ]);

        // 2. Guard Check
        $guardResponse = $this->withJwt('TL')
            ->getJson("/api/v1/projects/{$projectId}/guard");

        $guardResponse->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('allowed', true)
            ->assertJsonPath('projectStatus', 'REGISTERED');
    }

    /**
     * Test GET /api/v1/projects (Project switcher list endpoint).
     */
    public function test_get_projects_list_endpoint(): void
    {
        $response = $this->withJwt('TL')
            ->getJson('/api/v1/projects');

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'data' => [
                    '*' => [
                        'projectId',
                        'canonicalCode',
                        'projectName',
                        'status',
                        'active',
                        'moduleCount',
                        'taskCount',
                    ],
                ],
                'meta',
            ]);

        // Verify canonical projectId is present in the list
        $projects = $response->json('data');
        $projectIds = array_column($projects, 'projectId');
        $this->assertContains('01924b1e-7f32-7a81-9b12-45e8a1234567', $projectIds);
    }

    /**
     * Test GET /api/v1/projects with query filters (status & q).
     */
    public function test_get_projects_list_with_query_filter(): void
    {
        // 1. Filter by status
        $responseStatus = $this->withJwt('TL')
            ->getJson('/api/v1/projects?status=REGISTERED');

        $responseStatus->assertStatus(200)
            ->assertJsonPath('status', 'success');

        foreach ($responseStatus->json('data') as $item) {
            $this->assertEquals('REGISTERED', $item['status']);
        }

        // 2. Search query filter
        $responseSearch = $this->withJwt('TL')
            ->getJson('/api/v1/projects?q=Modernisasi');

        $responseSearch->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $data = $responseSearch->json('data');
        $this->assertNotEmpty($data);
        $this->assertEquals('01924b1e-7f32-7a81-9b12-45e8a1234567', $data[0]['projectId']);
    }

    /**
     * Test GET /api/v1/projects/{projectId} detail for canonical project with enriched stats.
     */
    public function test_get_project_detail_with_stats(): void
    {
        Http::fake([
            '*/projects/01924b1e-7f32-7a81-9b12-45e8a1234567' => Http::response([
                'projectId' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
                'canonicalCode' => '202601',
                'projectName' => 'Modernisasi Gedung Operasional',
                'clientId' => 'CL-001',
                'clientName' => 'PT Cakra Infrastruktur',
                'status' => 'REGISTERED',
                'active' => true,
                'createdAt' => '2026-10-01T09:00:00+07:00',
            ], 200),
        ]);

        $response = $this->withJwt('TL')
            ->getJson('/api/v1/projects/01924b1e-7f32-7a81-9b12-45e8a1234567');

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('projectId', '01924b1e-7f32-7a81-9b12-45e8a1234567')
            ->assertJsonPath('data.canonicalCode', '202601')
            ->assertJsonPath('data.status', 'REGISTERED')
            ->assertJsonPath('data.active', true)
            ->assertJsonStructure([
                'status',
                'projectId',
                'data' => [
                    'projectId',
                    'canonicalCode',
                    'projectName',
                    'clientId',
                    'clientName',
                    'status',
                    'active',
                    'moduleCount',
                    'taskCount',
                ],
            ]);
    }
}

