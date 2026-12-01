<?php

namespace App\Http\Controllers\Api\v1;

use App\Http\Controllers\Controller;
use App\Services\ExternalIntegrationService;
use App\Services\F2EmployeeServiceClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExternalProjectController extends Controller
{
    public function __construct(
        protected ExternalIntegrationService $integrationService,
        protected ?F2EmployeeServiceClient $f2Client = null
    ) {
        $this->f2Client ??= app(F2EmployeeServiceClient::class);
    }

    /**
     * Get list of projects for project switcher (Modul D-1 & Internal E-4).
     * Endpoint: GET /api/v1/projects
     */
    public function projectsIndex(Request $request): JsonResponse
    {
        $token = $request->bearerToken();
        $params = $request->only(['status', 'q', 'page', 'limit']);
        $result = $this->integrationService->getD1Projects($params, $token);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'traceId' => $result['traceId'] ?? null,
            'data' => $result['data'] ?? [],
            'meta' => $result['meta'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Get project execution readiness from Modul E-3 (Prioritas Utama P6).
     * Endpoint: GET /api/v1/projects/{projectId}/execution-readiness
     */
    public function executionReadiness(Request $request, string $projectId): JsonResponse
    {
        $token = $request->bearerToken();
        $result = $this->integrationService->getE3ExecutionReadiness($projectId, $token);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'projectId' => $projectId,
            'data' => $result['data'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Get latest approved baseline planning references from Modul E-3.
     * Endpoint: GET /api/v1/projects/{projectId}/planning-references
     */
    public function planningReferences(Request $request, string $projectId): JsonResponse
    {
        $result = $this->integrationService->getE3PlanningReferences($projectId, $request->bearerToken());

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'projectId' => $projectId,
            'data' => $result['data'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Get project intake / details information from Modul D-1 / Internal E-4.
     * Endpoint: GET /api/v1/projects/{projectId}
     */
    public function projectIntake(Request $request, string $projectId): JsonResponse
    {
        $token = $request->bearerToken();
        $result = $this->integrationService->getD1Project($projectId, $token);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'traceId' => $result['traceId'] ?? null,
            'projectId' => $projectId,
            'data' => $result['data'] ?? null,
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }

    /**
     * Alias for project details.
     * Endpoint: GET /api/v1/projects/{projectId}
     */
    public function projectDetail(Request $request, string $projectId): JsonResponse
    {
        return $this->projectIntake($request, $projectId);
    }

    /**
     * Validate project guard (must be REGISTERED in D-1).
     * Endpoint: GET /api/v1/projects/{projectId}/guard
     */
    public function projectGuard(Request $request, string $projectId): JsonResponse
    {
        $token = $request->bearerToken();
        $guard = $this->integrationService->guardD1ProjectStatus($projectId, $token);

        return response()->json([
            'status' => $guard['allowed'] ? 'success' : 'error',
            'code' => $guard['code'] ?? ($guard['allowed'] ? 'OK' : 'PROJECT_NOT_REGISTERED'),
            'projectId' => $projectId,
            'allowed' => $guard['allowed'],
            'projectStatus' => $guard['status'],
            'message' => $guard['message'],
            'data' => $guard['project'] ?? null,
        ], $guard['httpStatus'] ?? ($guard['allowed'] ? 200 : 422));
    }

    /**
     * List employees from Modul SDM F-2 for task assignee dropdowns.
     * Endpoint: GET /api/v1/employees
     */
    public function employees(Request $request): JsonResponse
    {
        $search = $request->input('q') ?? $request->input('search');
        $result = $this->f2Client->listEmployees($request->bearerToken(), is_string($search) ? $search : null);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'code' => $result['code'] ?? null,
            'data' => $result['data'] ?? [],
            'message' => $result['message'] ?? null,
        ], $result['status'] ?? 200);
    }
}

