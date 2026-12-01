<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JwtAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_missing_bearer_token_returns_401(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('status', 'error');
    }

    public function test_legacy_mock_token_and_unsigned_base64_are_rejected_with_401(): void
    {
        $this->withHeader('Authorization', 'Bearer mock_tl')
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);

        $unsigned = base64_encode(json_encode([
            'accountId' => '01926df4-0001-7000-8000-000000000001',
            'roleCode' => 'TL',
            'exp' => time() + 3600,
        ]));

        $this->withHeader('Authorization', "Bearer {$unsigned}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_forged_jwt_with_wrong_secret_returns_401(): void
    {
        $forged = $this->generateJwt(
            ['accountId' => '01926df4-0001-7000-8000-000000000001', 'roleCode' => 'TL'],
            3600,
            'wrong-secret-key-not-f1'
        );

        $this->withHeader('Authorization', "Bearer {$forged}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_tampered_payload_with_original_signature_returns_401(): void
    {
        $valid = $this->authTokenForRole('EMPLOYEE');
        [$headerB64, , $sigB64] = explode('.', $valid);

        $tamperedPayload = rtrim(strtr(base64_encode(json_encode([
            'accountId' => '01926df4-0001-7000-8000-000000000001',
            'roleCode' => 'TL',
            'exp' => time() + 3600,
        ])), '+/', '-_'), '=');

        $this->withHeader('Authorization', "Bearer {$headerB64}.{$tamperedPayload}.{$sigB64}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_alg_none_jwt_returns_401(): void
    {
        $token = $this->generateJwt(
            ['accountId' => '01926df4-0001-7000-8000-000000000001', 'roleCode' => 'TL'],
            3600,
            null,
            ['alg' => 'none', 'typ' => 'JWT']
        );

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_expired_jwt_returns_401(): void
    {
        $expired = $this->generateJwt(
            ['accountId' => '01926df4-0001-7000-8000-000000000001', 'roleCode' => 'TL'],
            -60
        );

        $this->withHeader('Authorization', "Bearer {$expired}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_jwt_without_exp_claim_returns_401(): void
    {
        $headerB64 = rtrim(strtr(base64_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'])), '+/', '-_'), '=');
        $payloadB64 = rtrim(strtr(base64_encode(json_encode([
            'accountId' => '01926df4-0001-7000-8000-000000000001',
            'roleCode' => 'TL',
        ])), '+/', '-_'), '=');
        $secret = (string) config('services.f1.jwt_secret');
        $sigB64 = rtrim(strtr(base64_encode(hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $secret, true)), '+/', '-_'), '=');

        $this->withHeader('Authorization', "Bearer {$headerB64}.{$payloadB64}.{$sigB64}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_valid_hs256_jwt_maps_f1_roles_to_e4_roles(): void
    {
        $this->withJwt('PM')
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.role', 'PROJECT_MANAGER')
            ->assertJsonPath('data.roleCode', 'PM');

        $this->withJwt('TL')
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.role', 'TECHNICAL_LEAD')
            ->assertJsonPath('data.roleCode', 'TL');

        $this->withJwt('EMPLOYEE')
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.role', 'ASSIGNEE')
            ->assertJsonPath('data.roleCode', 'EMPLOYEE');

        $this->withJwt('SPECIALIST')
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.role', 'ASSIGNEE')
            ->assertJsonPath('data.roleCode', 'SPECIALIST');
    }

    public function test_empty_jwt_secret_fails_closed_with_401(): void
    {
        $token = $this->authTokenForRole('TL');
        config(['services.f1.jwt_secret' => '']);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_demo_tokens_route_returns_404_in_production_and_default(): void
    {
        $this->getJson('/api/v1/auth/demo-tokens')
            ->assertStatus(404);

        $originalEnv = config('app.env');
        config(['app.env' => 'production']);

        try {
            $this->getJson('/api/v1/auth/demo-tokens')
                ->assertStatus(404);
        } finally {
            config(['app.env' => $originalEnv]);
        }
    }
}
