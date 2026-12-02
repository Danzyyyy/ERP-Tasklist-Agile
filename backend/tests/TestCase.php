<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        if (!config('services.f1.jwt_secret')) {
            config(['services.f1.jwt_secret' => hash('sha256', 'phpunit-ephemeral-signing-key')]);
        }
    }

    /**
     * Generate a signed JWT for tests using F1_JWT_SECRET (or a custom secret).
     */
    protected function generateJwt(
        array $claims = [],
        int $ttlSeconds = 3600,
        ?string $secret = null,
        array $header = ['alg' => 'HS256', 'typ' => 'JWT']
    ): string {
        $now = time();
        $payload = array_merge([
            'accountId' => '01926df4-0001-7000-8000-000000000001',
            'roleCode' => 'TL',
            'iat' => $now,
            'exp' => $now + $ttlSeconds,
        ], $claims);

        $headerB64 = $this->base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR));
        $payloadB64 = $this->base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));

        $signingKey = $secret ?? (string) config('services.f1.jwt_secret', '');
        $signature = hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $signingKey, true);
        $sigB64 = $this->base64UrlEncode($signature);

        return "{$headerB64}.{$payloadB64}.{$sigB64}";
    }

    /**
     * Return a valid HS256 JWT token for canonical F-1 test personas.
     */
    protected function authTokenForRole(string $roleCode = 'TL', array $overrides = []): string
    {
        $presets = [
            'TL' => [
                'accountId' => '01926df4-0001-7000-8000-000000000001',
                'name' => 'Fauzan (Technical Lead)',
                'email' => 'tl@anaheim.id',
                'roleCode' => 'TL',
            ],
            'PM' => [
                'accountId' => '01926df4-0002-7000-8000-000000000002',
                'name' => 'Tubagus M. Wildan (Project Manager)',
                'email' => 'pm@anaheim.id',
                'roleCode' => 'PM',
            ],
            'EMPLOYEE' => [
                'accountId' => '01926df4-0003-7000-8000-000000000003',
                'name' => 'Ariel (Frontend Dev)',
                'email' => 'dev@anaheim.id',
                'roleCode' => 'EMPLOYEE',
            ],
            'SPECIALIST' => [
                'accountId' => '01926df4-0005-7000-8000-000000000005',
                'name' => 'Muhamad Fajri (Backend Dev)',
                'email' => 'fajri@anaheim.id',
                'roleCode' => 'SPECIALIST',
            ],
            'TESTER' => [
                'accountId' => '01926df4-0004-7000-8000-000000000004',
                'name' => 'Valdric (QA Tester)',
                'email' => 'tester@anaheim.id',
                'roleCode' => 'TESTER',
            ],
        ];

        $claims = array_merge($presets[strtoupper($roleCode)] ?? ['roleCode' => $roleCode], $overrides);

        return $this->generateJwt($claims);
    }

    /**
     * Attach a valid Bearer JWT header for the requested F-1 role code.
     */
    protected function withJwt(string $roleCode = 'TL', array $overrides = []): static
    {
        return $this->withHeader('Authorization', 'Bearer ' . $this->authTokenForRole($roleCode, $overrides));
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
