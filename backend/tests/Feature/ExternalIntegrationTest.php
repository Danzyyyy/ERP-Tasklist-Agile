<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExternalIntegrationTest extends TestCase
{
    use RefreshDatabase;

    private string $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    public function test_auth_login_calls_real_f1_endpoint_with_trace_id_and_no_mock_fallback(): void
    {
        Http::fake([
            '*/auth/login' => Http::response([
                'accessToken' => 'jwt.token.value',
                'tokenType' => 'Bearer',
                'expiresIn' => 3600,
                'account' => [
                    'accountId' => '01926df4-0001-7000-8000-000000000001',
                    'name' => 'Amaliyah (TL)',
                    'roleCode' => 'TL',
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'emailOrUsername' => 'amaliyah.tl',
            'password' => 'test-credential',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.accessToken', 'jwt.token.value')
            ->assertJsonPath('data.account.roleCode', 'TL');

        Http::assertSent(fn ($req) => $req->hasHeader('X-Trace-Id'));
    }

    public function test_f1_identity_and_role_use_openapi_v060_paths_and_drop_indonesian_aliases(): void
    {
        $accountId = '01929b4a-6e2a-7b3f-8c71-0ab4e3d9f2a1';

        Http::fake([
            "*/identity/accounts/{$accountId}" => Http::response([
                'accountId' => $accountId,
                'employeeId' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a90',
                'name' => 'Dwi Saputra',
                'roleCode' => 'EMPLOYEE',
                'status' => 'active',
            ], 200),
            "*/accounts/{$accountId}/role" => Http::response([
                'accountId' => $accountId,
                'roleCode' => 'EMPLOYEE',
                'status' => 'active',
            ], 200),
        ]);

        $this->withJwt('TL')
            ->getJson("/api/v1/identity/accounts/{$accountId}")
            ->assertStatus(200)
            ->assertJsonPath('data.accountId', $accountId)
            ->assertJsonPath('data.roleCode', 'EMPLOYEE');

        $this->withJwt('TL')
            ->getJson("/api/v1/accounts/{$accountId}/role")
            ->assertStatus(200)
            ->assertJsonPath('data.roleCode', 'EMPLOYEE')
            ->assertJsonPath('data.status', 'active');

        // Deprecated Indonesian paths must not exist
        $this->withJwt('TL')->getJson("/api/v1/identitas/akun/{$accountId}")->assertStatus(404);
        $this->withJwt('TL')->getJson("/api/v1/akun/{$accountId}/peran")->assertStatus(404);
    }

    public function test_upstream_outages_fail_closed_with_503_and_trace_id(): void
    {
        $accountId = '01929b4a-6e2a-7b3f-8c71-0ab4e3d9f2a1';

        Http::fake(function () {
            throw new ConnectionException('Connection refused');
        });

        $this->postJson('/api/v1/auth/login', [
            'emailOrUsername' => 'tl@anaheim.id',
            'password' => 'test-credential',
        ])->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE')
            ->assertJsonStructure(['traceId']);

        $this->withJwt('TL')->getJson("/api/v1/identity/accounts/{$accountId}")
            ->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->getJson("/api/v1/accounts/{$accountId}/role")
            ->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->getJson('/api/v1/projects')
            ->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');

        $this->withJwt('TL')->getJson("/api/v1/projects/{$this->projectId}/execution-readiness")
            ->assertStatus(503)
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');
    }

    public function test_e3_does_not_receive_raw_tl_or_employee_jwt_and_treats_403_as_unverified(): void
    {
        config(['services.e3.token' => 'service-e3-token']);

        Http::fake([
            "*/projects/{$this->projectId}/execution-readiness" => Http::response([
                'projectId' => $this->projectId,
                'readyForExecution' => true,
            ], 200),
        ]);

        // TL caller must NOT send raw TL JWT to E-3; must use configured service token
        $tlJwt = $this->authTokenForRole('TL');
        $this->withHeader('Authorization', "Bearer {$tlJwt}")
            ->getJson("/api/v1/projects/{$this->projectId}/execution-readiness")
            ->assertStatus(200);

        Http::assertSent(function ($req) use ($tlJwt) {
            $auth = $req->header('Authorization')[0] ?? '';
            return $auth === 'Bearer service-e3-token' && $auth !== "Bearer {$tlJwt}";
        });

        // PM caller forwards PM JWT
        $pmJwt = $this->authTokenForRole('PM');
        $this->withHeader('Authorization', "Bearer {$pmJwt}")
            ->getJson("/api/v1/projects/{$this->projectId}/execution-readiness")
            ->assertStatus(200);

        Http::assertSent(function ($req) use ($pmJwt) {
            return ($req->header('Authorization')[0] ?? '') === "Bearer {$pmJwt}";
        });
    }

    public function test_e3_403_returns_unverified_403_rather_than_ready_for_execution_false(): void
    {
        Http::fake([
            "*/projects/{$this->projectId}/execution-readiness" => Http::response([
                'code' => 'FORBIDDEN',
                'message' => 'Akses ditolak E-3',
            ], 403),
        ]);

        $this->withJwt('PM')
            ->getJson("/api/v1/projects/{$this->projectId}/execution-readiness")
            ->assertStatus(403)
            ->assertJsonPath('code', 'E3_UNVERIFIED');
    }

    public function test_d1_projects_list_and_detail_read_real_d1_without_fallback_mocks(): void
    {
        Http::fake([
            '*/projects*' => function ($request) {
                if (str_ends_with($request->url(), "/projects/{$this->projectId}")) {
                    return Http::response([
                        'projectId' => $this->projectId,
                        'canonicalCode' => 'PRJ-ANU-2026-001',
                        'projectName' => 'Sistem Terpadu Nimbus Core Enterprise ERP',
                        'clientId' => 'PTNSP',
                        'clientName' => 'PT Nusantara Sejahtera Pratama, Tbk.',
                        'status' => 'REGISTERED',
                        'active' => true,
                        'createdAt' => '2026-02-15T08:30:00+07:00',
                    ], 200);
                }

                return Http::response([
                    'data' => [
                        [
                            'projectId' => $this->projectId,
                            'canonicalCode' => 'PRJ-ANU-2026-001',
                            'projectName' => 'Sistem Terpadu Nimbus Core Enterprise ERP',
                            'status' => 'REGISTERED',
                            'active' => true,
                        ],
                    ],
                    'meta' => ['total' => 1, 'page' => 1, 'limit' => 50],
                ], 200);
            },
        ]);

        $this->withJwt('TL')
            ->getJson('/api/v1/projects?status=REGISTERED')
            ->assertStatus(200)
            ->assertJsonPath('data.0.projectId', $this->projectId)
            ->assertJsonPath('meta.total', 1);

        $this->withJwt('TL')
            ->getJson("/api/v1/projects/{$this->projectId}")
            ->assertStatus(200)
            ->assertJsonPath('projectId', $this->projectId)
            ->assertJsonPath('data.status', 'REGISTERED');
    }
}
