<?php

namespace App\Services;

use App\Models\Module;
use App\Models\Task;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ExternalIntegrationService
{
    private const E3_ALLOWED_ROLES = ['PM', 'ADMIN', 'COO', 'CTO'];

    protected string $f1BaseUrl;
    protected string $d1BaseUrl;
    protected string $e3BaseUrl;
    protected bool $d1EnforceGuard;

    public function __construct()
    {
        $this->f1BaseUrl = rtrim((string) config('services.f1.url', env('F1_SERVICE_URL', 'https://ppl-f-13948.containers.snapdeploy.app')), '/');
        $this->d1BaseUrl = rtrim((string) config('services.d1.url', env('D1_SERVICE_URL', 'https://d1-project-intake.vercel.app/api/v1')), '/');
        $this->e3BaseUrl = rtrim((string) config('services.e3.url', env('E3_SERVICE_URL', 'https://e3.tubes.my.id/api/v1')), '/');
        $this->d1EnforceGuard = (bool) config('services.d1.enforce_guard', env('D1_ENFORCE_GUARD', true));
    }

    protected function resolveTraceId(): string
    {
        $incoming = request()?->header('X-Trace-Id');

        return is_string($incoming) && trim($incoming) !== ''
            ? trim($incoming)
            : (string) Str::uuid7();
    }

    protected function httpClient(?string $token, string $traceId): PendingRequest
    {
        $client = Http::timeout(3)
            ->acceptJson()
            ->withHeaders(['X-Trace-Id' => $traceId]);

        if ($token !== null && trim($token) !== '') {
            $client = $client->withToken($token);
        }

        return $client;
    }

    /**
     * E-3 only accepts PM, ADMIN, COO, or CTO tokens.
     * Never forward raw TL, EMPLOYEE, SPECIALIST, or TESTER JWTs to E-3.
     */
    protected function resolveE3Token(?string $callerToken): ?string
    {
        if ($callerToken !== null && trim($callerToken) !== '') {
            $parts = explode('.', trim($callerToken));
            if (count($parts) === 3) {
                $b64 = strtr($parts[1], '-_', '+/');
                $rem = strlen($b64) % 4;
                if ($rem > 0) {
                    $b64 .= str_repeat('=', 4 - $rem);
                }
                $decoded = base64_decode($b64, true);
                if ($decoded !== false) {
                    $payload = json_decode($decoded, true);
                    if (is_array($payload)) {
                        $roleCode = strtoupper((string) ($payload['roleCode'] ?? $payload['role'] ?? ''));
                        if (in_array($roleCode, self::E3_ALLOWED_ROLES, true)) {
                            return $callerToken;
                        }

                        return config('services.e3.token');
                    }
                }
            }
        }

        return config('services.e3.token');
    }

    /**
     * Authenticate via Modul F-1 (POST /auth/login). Fail-closed 503 when F-1 is unreachable.
     */
    public function loginF1(string $usernameOrEmail, string $password, bool $rememberMe = false): array
    {
        $traceId = $this->resolveTraceId();
        $payload = [
            'emailOrUsername' => $usernameOrEmail,
            'password' => $password,
            'rememberMe' => $rememberMe,
        ];

        try {
            $response = $this->httpClient(null, $traceId)
                ->post("{$this->f1BaseUrl}/auth/login", $payload);

            if ($response->successful()) {
                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $response->json(),
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan autentikasi Modul F-1 mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'INVALID_CREDENTIALS',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Email/username atau password salah.',
                'details' => $response->json(),
            ];
        } catch (\Throwable $e) {
            Log::warning("[F-1 Integration][traceId={$traceId}] Connection error to {$this->f1BaseUrl}: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan autentikasi Modul F-1 tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Get user identity from Modul F-1 OpenAPI v0.6.0 (GET /identity/accounts/{accountId}).
     * Fail-closed 503 when F-1 is unreachable.
     */
    public function getF1Identity(string $accountId, ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();

        try {
            $response = $this->httpClient($token, $traceId)
                ->get("{$this->f1BaseUrl}/identity/accounts/{$accountId}");

            if ($response->successful()) {
                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $response->json(),
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan identitas Modul F-1 mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'ACCOUNT_NOT_FOUND',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Data identitas akun tidak ditemukan pada Modul F-1.',
            ];
        } catch (\Throwable $e) {
            Log::warning("[F-1 Integration][traceId={$traceId}] Identity check failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan identitas Modul F-1 tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Get account role from Modul F-1 OpenAPI v0.6.0 (GET /accounts/{accountId}/role).
     * Fail-closed 503 when F-1 is unreachable.
     */
    public function getF1Role(string $accountId, ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();

        try {
            $response = $this->httpClient($token, $traceId)
                ->get("{$this->f1BaseUrl}/accounts/{$accountId}/role");

            if ($response->successful()) {
                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $response->json(),
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan peran Modul F-1 mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'ACCOUNT_NOT_FOUND',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Data peran akun tidak ditemukan pada Modul F-1.',
            ];
        } catch (\Throwable $e) {
            Log::warning("[F-1 Integration][traceId={$traceId}] Role check failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan peran Modul F-1 tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Get list of projects from Modul D-1 (GET /projects).
     * Fail-closed 503 when D-1 is unreachable.
     */
    public function getD1Projects(array $queryParams = [], ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();
        $statusFilter = $queryParams['status'] ?? null;

        try {
            $query = array_filter([
                'status' => ($statusFilter && $statusFilter !== 'ALL') ? $statusFilter : null,
                'q' => $queryParams['q'] ?? null,
                'page' => $queryParams['page'] ?? null,
                'limit' => $queryParams['limit'] ?? 50,
            ], fn ($v) => !is_null($v) && $v !== '');

            $response = $this->httpClient($token, $traceId)
                ->get("{$this->d1BaseUrl}/projects", $query);

            if ($response->successful()) {
                $body = $response->json();
                $remoteProjects = $body['data'] ?? $body['items'] ?? [];

                $allProjects = [];
                foreach ($remoteProjects as $p) {
                    $pid = $p['projectId'] ?? '';
                    $p['moduleCount'] = Module::where('project_id', $pid)->count();
                    $p['taskCount'] = Task::whereHas('module', fn ($q) => $q->where('project_id', $pid))->count();
                    $allProjects[] = $p;
                }

                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $allProjects,
                    'meta' => [
                        'total' => (int) ($body['meta']['total'] ?? count($allProjects)),
                        'page' => (int) ($body['meta']['page'] ?? 1),
                        'limit' => (int) ($body['meta']['limit'] ?? count($allProjects)),
                    ],
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan D-1 Project Intake mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'D1_REQUEST_FAILED',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Gagal memuat daftar proyek dari Modul D-1.',
            ];
        } catch (\Throwable $e) {
            Log::warning("[D-1 Integration][traceId={$traceId}] Project list fetch failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan D-1 Project Intake tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Get canonical project details from Modul D-1 (GET /projects/{projectId}, direct JSON object, WIB +07:00).
     * Fail-closed: returns 503 UPSTREAM_UNAVAILABLE if D-1 cannot be reached or returns 5xx.
     */
    public function getD1Project(string $projectId, ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();

        try {
            $response = $this->httpClient($token, $traceId)
                ->get("{$this->d1BaseUrl}/projects/{$projectId}");

            if ($response->successful()) {
                $data = $response->json();
                if (isset($data['data']) && is_array($data['data'])) {
                    $data = $data['data'];
                }

                $data['moduleCount'] = Module::where('project_id', $projectId)->count();
                $data['taskCount'] = Task::whereHas('module', fn ($q) => $q->where('project_id', $projectId))->count();

                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $data,
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan D-1 Project Intake mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'PROJECT_NOT_FOUND',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Proyek tidak ditemukan pada sistem Intake D-1.',
                'details' => $response->json(),
            ];
        } catch (\Throwable $e) {
            Log::warning("[D-1 Integration][traceId={$traceId}] Project lookup failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan D-1 Project Intake tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Guard validator: Checks if project exists and has status REGISTERED in Modul D-1.
     * Enforced fail-closed for module, feature, and task creation.
     */
    public function guardD1ProjectStatus(string $projectId, ?string $token = null): array
    {
        $result = $this->getD1Project($projectId, $token);

        if (!$result['success']) {
            if (($result['status'] ?? 503) >= 500 || ($result['code'] ?? '') === 'UPSTREAM_UNAVAILABLE') {
                return [
                    'allowed' => false,
                    'httpStatus' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $result['traceId'] ?? null,
                    'status' => 'UNAVAILABLE',
                    'message' => $result['message'] ?? 'Layanan D-1 Project Intake tidak dapat dihubungi.',
                    'project' => null,
                ];
            }

            return [
                'allowed' => false,
                'httpStatus' => 422,
                'code' => 'PROJECT_NOT_REGISTERED',
                'traceId' => $result['traceId'] ?? null,
                'status' => 'NOT_FOUND',
                'message' => $result['message'] ?? "Proyek {$projectId} tidak terdaftar di sistem Intake D-1.",
                'project' => null,
            ];
        }

        $projectData = $result['data'] ?? [];
        $status = $projectData['status'] ?? '';

        if ($status !== 'REGISTERED') {
            return [
                'allowed' => false,
                'httpStatus' => 422,
                'code' => 'PROJECT_NOT_REGISTERED',
                'traceId' => $result['traceId'] ?? null,
                'status' => $status,
                'message' => "Proyek belum berstatus REGISTERED pada sistem Intake D-1 (Status saat ini: {$status}).",
                'project' => $projectData,
            ];
        }

        return [
            'allowed' => true,
            'httpStatus' => 200,
            'code' => 'OK',
            'traceId' => $result['traceId'] ?? null,
            'status' => 'REGISTERED',
            'message' => 'Proyek terverifikasi dan berstatus REGISTERED.',
            'project' => $projectData,
        ];
    }

    /**
     * Get project execution readiness from Modul E-3 (GET /projects/{projectId}/execution-readiness).
     * Never forwards raw TL/EMPLOYEE tokens; treats 403 as unverified (not readyForExecution=false).
     */
    public function getE3ExecutionReadiness(string $projectId, ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();
        $e3Token = $this->resolveE3Token($token);

        try {
            $response = $this->httpClient($e3Token, $traceId)
                ->get("{$this->e3BaseUrl}/projects/{$projectId}/execution-readiness");

            if ($response->successful()) {
                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $response->json(),
                ];
            }

            if ($response->status() === 403) {
                return [
                    'success' => false,
                    'status' => 403,
                    'code' => 'E3_UNVERIFIED',
                    'verified' => false,
                    'traceId' => $traceId,
                    'message' => 'Status kesiapan eksekusi Modul E-3 belum terverifikasi (HTTP 403 Forbidden).',
                    'details' => $response->json(),
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan Modul E-3 (Execution Readiness) mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'EXECUTION_READINESS_NOT_FOUND',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Kesiapan eksekusi proyek tidak ditemukan pada Modul E-3.',
                'details' => $response->json(),
            ];
        } catch (\Throwable $e) {
            Log::warning("[E-3 Integration][traceId={$traceId}] Execution readiness check failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan Modul E-3 (Execution Readiness) tidak dapat dihubungi atau timeout.',
            ];
        }
    }

    /**
     * Get latest approved baseline planning references from Modul E-3
     * (GET /projects/{projectId}/planning-references).
     */
    public function getE3PlanningReferences(string $projectId, ?string $token = null): array
    {
        $traceId = $this->resolveTraceId();
        $e3Token = $this->resolveE3Token($token);

        try {
            $response = $this->httpClient($e3Token, $traceId)
                ->get("{$this->e3BaseUrl}/projects/{$projectId}/planning-references");

            if ($response->successful()) {
                return [
                    'success' => true,
                    'status' => 200,
                    'traceId' => $traceId,
                    'data' => $response->json(),
                ];
            }

            if ($response->status() === 403) {
                return [
                    'success' => false,
                    'status' => 403,
                    'code' => 'E3_UNVERIFIED',
                    'verified' => false,
                    'traceId' => $traceId,
                    'message' => 'Referensi perencanaan Modul E-3 belum terverifikasi (HTTP 403 Forbidden).',
                    'details' => $response->json(),
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'traceId' => $traceId,
                    'message' => 'Layanan Modul E-3 (Planning References) mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'PLANNING_REFERENCES_NOT_FOUND',
                'traceId' => $traceId,
                'message' => $response->json('message') ?? 'Referensi perencanaan tidak ditemukan pada Modul E-3.',
                'details' => $response->json(),
            ];
        } catch (\Throwable $e) {
            Log::warning("[E-3 Integration][traceId={$traceId}] Planning references lookup failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan Modul E-3 (Planning References) tidak dapat dihubungi atau timeout.',
            ];
        }
    }
}
