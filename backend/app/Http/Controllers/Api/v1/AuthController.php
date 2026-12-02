<?php

namespace App\Http\Controllers\Api\v1;

use App\Http\Controllers\Controller;
use App\Services\ExternalIntegrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(
        protected ExternalIntegrationService $integrationService
    ) {}

    /**
     * User Login endpoint via Modul F-1 (POST /auth/login).
     * Accessible by Frontend to obtain real JWT or mock development token.
     */
    public function login(Request $request): JsonResponse
    {
        $usernameOrEmail = $request->input('emailOrUsername')
            ?? $request->input('username')
            ?? $request->input('email');

        $password = $request->input('password', '');
        $rememberMe = (bool) $request->input('rememberMe', false);

        if (empty($usernameOrEmail)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Parameter emailOrUsername/username dan password wajib diisi.',
            ], 422);
        }

        $result = $this->integrationService->loginF1($usernameOrEmail, $password, $rememberMe);

        if (!$result['success']) {
            return response()->json([
                'status' => 'error',
                'code' => $result['code'] ?? null,
                'traceId' => $result['traceId'] ?? null,
                'message' => $result['message'] ?? 'Login gagal.',
                'details' => $result['details'] ?? null,
            ], $result['status'] ?? 401);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Login berhasil.',
            'data' => $result['data'],
        ], 200);
    }

    /**
     * Get identity of an account via Modul F-1 (GET /identity/accounts/{accountId}).
     */
    public function getAccountIdentity(Request $request, string $accountId): JsonResponse
    {
        $token = $request->bearerToken();
        $result = $this->integrationService->getF1Identity($accountId, $token);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'traceId' => $result['traceId'] ?? null,
            'data' => $result['data'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Get role of an account via Modul F-1 (GET /accounts/{accountId}/role).
     */
    public function getAccountRole(Request $request, string $accountId): JsonResponse
    {
        $token = $request->bearerToken();
        $result = $this->integrationService->getF1Role($accountId, $token);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'traceId' => $result['traceId'] ?? null,
            'data' => $result['data'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Get details of currently authenticated user.
     */
    public function me(Request $request): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');

        return response()->json([
            'status' => 'success',
            'data' => $authUser,
        ]);
    }
}
