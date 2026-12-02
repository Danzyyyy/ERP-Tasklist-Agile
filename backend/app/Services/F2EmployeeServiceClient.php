<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class F2EmployeeServiceClient
{
    protected string $baseUrl;
    protected ?string $serviceToken;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.f2.url', env('F2_SERVICE_URL', 'http://127.0.0.1:8080/api/v1')), '/');
        $this->serviceToken = config('services.f2.token');
    }

    /**
     * Fetch employees from Modul SDM F-2 (GET /sdm or /employees).
     * Fail-closed: returns 503 UPSTREAM_UNAVAILABLE when F-2 is unreachable or returns 5xx.
     */
    public function listEmployees(?string $token = null, ?string $search = null): array
    {
        $bearer = $token ?: $this->serviceToken;
        $incomingTrace = request()?->header('X-Trace-Id');
        $traceId = is_string($incomingTrace) && trim($incomingTrace) !== '' ? trim($incomingTrace) : (string) Str::uuid7();

        try {
            $request = Http::timeout(3)->acceptJson()->withHeaders(['X-Trace-Id' => $traceId]);
            if ($bearer) {
                $request = $request->withToken($bearer);
            }

            $query = $search ? ['q' => $search] : [];
            $response = $request->get("{$this->baseUrl}/sdm", $query);

            if ($response->status() === 404) {
                $fallbackRequest = Http::timeout(3)->acceptJson()->withHeaders(['X-Trace-Id' => $traceId]);
                if ($bearer) {
                    $fallbackRequest = $fallbackRequest->withToken($bearer);
                }
                $response = $fallbackRequest->get("{$this->baseUrl}/employees", $query);
            }

            if ($response->successful()) {
                $body = $response->json();
                $rawItems = $body['items'] ?? $body['data'] ?? (is_array($body) && array_is_list($body) ? $body : []);

                $employees = array_values(array_filter(array_map(function ($emp) {
                    if (!is_array($emp)) {
                        return null;
                    }
                    $employeeId = $emp['employeeId'] ?? $emp['id'] ?? null;
                    $name = $emp['name'] ?? $emp['namaLengkap'] ?? $emp['fullName'] ?? null;
                    if (!$employeeId || !$name) {
                        return null;
                    }

                    return [
                        'employeeId' => (string) $employeeId,
                        'name' => (string) $name,
                        'position' => $emp['position'] ?? $emp['namaJabatan'] ?? null,
                        'status' => $emp['status'] ?? $emp['statusKerja'] ?? 'active',
                    ];
                }, is_array($rawItems) ? $rawItems : [])));

                if ($search !== null && trim($search) !== '') {
                    $needle = strtolower(trim($search));
                    $employees = array_values(array_filter($employees, function (array $emp) use ($needle) {
                        return str_contains(strtolower($emp['name']), $needle)
                            || str_contains(strtolower((string) ($emp['position'] ?? '')), $needle);
                    }));
                }

                return [
                    'success' => true,
                    'status' => 200,
                    'data' => $employees,
                ];
            }

            if ($response->serverError()) {
                return [
                    'success' => false,
                    'status' => 503,
                    'code' => 'UPSTREAM_UNAVAILABLE',
                    'message' => 'Layanan SDM F-2 mengalami gangguan (5xx).',
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => $response->json('code') ?? 'F2_REQUEST_FAILED',
                'message' => $response->json('message') ?? 'Gagal mengambil daftar pegawai dari Modul SDM F-2.',
            ];
        } catch (\Throwable $e) {
            Log::warning("[F-2 Integration] Employee list lookup failed: " . $e->getMessage());

            return [
                'success' => false,
                'status' => 503,
                'code' => 'UPSTREAM_UNAVAILABLE',
                'traceId' => $traceId,
                'message' => 'Layanan SDM F-2 tidak dapat dihubungi.',
            ];
        }
    }

    /**
     * Look up a single employee by employeeId from Modul SDM F-2.
     */
    public function findEmployee(string $employeeId, ?string $token = null): array
    {
        $listResult = $this->listEmployees($token);
        if (!$listResult['success']) {
            return $listResult;
        }

        foreach ($listResult['data'] as $employee) {
            if ($employee['employeeId'] === $employeeId) {
                return [
                    'success' => true,
                    'status' => 200,
                    'data' => $employee,
                ];
            }
        }

        return [
            'success' => false,
            'status' => 404,
            'code' => 'EMPLOYEE_NOT_FOUND',
            'message' => "Pegawai dengan employeeId {$employeeId} tidak ditemukan pada Modul SDM F-2.",
        ];
    }
}
