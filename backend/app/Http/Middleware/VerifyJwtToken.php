<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class VerifyJwtToken
{
    /**
     * Handle an incoming request.
     * Verifies Bearer HS256 JWT locally using F1_JWT_SECRET without calling F-1 endpoints.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $authHeader = $request->header('Authorization');

        if (!$authHeader || !str_starts_with($authHeader, 'Bearer ')) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthenticated: Bearer token is missing or invalid.',
            ], 401);
        }

        $token = trim(substr($authHeader, 7));

        $user = $this->parseToken($token);

        if (!$user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid or expired token.',
            ], 401);
        }

        $request->attributes->set('auth_user', $user);

        return $next($request);
    }

    /**
     * Parse and verify an HS256-signed JWT locally using F1_JWT_SECRET.
     */
    protected function parseToken(string $token): ?array
    {
        if ($token === '') {
            return null;
        }

        $secret = (string) config('services.f1.jwt_secret', '');
        if ($secret === '') {
            Log::warning('[JWT] F1_JWT_SECRET is not configured; rejecting token.');
            return null;
        }

        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;

        $headerJson = $this->base64UrlDecode($headerB64);
        $payloadJson = $this->base64UrlDecode($payloadB64);
        $providedSig = $this->base64UrlDecode($sigB64);

        if ($headerJson === null || $payloadJson === null || $providedSig === null) {
            return null;
        }

        $header = json_decode($headerJson, true);
        if (!is_array($header) || ($header['alg'] ?? null) !== 'HS256') {
            return null;
        }

        $expectedSig = hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $secret, true);
        if (!hash_equals($expectedSig, $providedSig)) {
            return null;
        }

        $payload = json_decode($payloadJson, true);
        if (!is_array($payload)) {
            return null;
        }

        $now = time();

        if (!isset($payload['exp']) || !is_numeric($payload['exp']) || (int) $payload['exp'] <= $now) {
            return null;
        }

        if (isset($payload['nbf']) && is_numeric($payload['nbf']) && (int) $payload['nbf'] > $now) {
            return null;
        }

        if (!isset($payload['roleCode']) && !isset($payload['role'])) {
            return null;
        }

        if (!isset($payload['accountId']) && !isset($payload['sub']) && !isset($payload['id'])) {
            return null;
        }

        return $this->formatUserData($payload);
    }

    protected function base64UrlDecode(string $input): ?string
    {
        if ($input === '') {
            return null;
        }

        $remainder = strlen($input) % 4;
        if ($remainder > 0) {
            $input .= str_repeat('=', 4 - $remainder);
        }

        $decoded = base64_decode(strtr($input, '-_', '+/'), true);

        return $decoded !== false ? $decoded : null;
    }

    /**
     * Map F-1 role claims to E-4 roles per Bab 3.3 Alur Sistem v1.5:
     * PM -> PROJECT_MANAGER, TL -> TECHNICAL_LEAD, EMPLOYEE/SPECIALIST -> ASSIGNEE.
     */
    protected function formatUserData(array $payload): array
    {
        $rawRole = (string) ($payload['roleCode'] ?? $payload['role'] ?? '');
        $normalizedRawRole = strtoupper($rawRole);

        $mappedRole = match ($normalizedRawRole) {
            'PM', 'PROJECT_MANAGER' => 'PROJECT_MANAGER',
            'TL', 'TECHNICAL_LEAD' => 'TECHNICAL_LEAD',
            'EMPLOYEE', 'SPECIALIST', 'DEV', 'DEVELOPER', 'ASSIGNEE' => 'ASSIGNEE',
            'TESTER', 'QA' => 'TESTER',
            default => $normalizedRawRole,
        };

        return [
            'id' => (string) ($payload['accountId'] ?? $payload['sub'] ?? $payload['id']),
            'name' => $payload['name'] ?? $payload['username'] ?? 'User',
            'email' => $payload['email'] ?? null,
            'role' => $mappedRole,
            'roleCode' => $rawRole,
        ];
    }
}
