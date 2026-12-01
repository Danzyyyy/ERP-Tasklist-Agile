<?php

namespace App\Http\Controllers\Api\v1;

use App\Http\Controllers\Controller;
use App\Models\Feature;
use App\Models\Module;
use App\Services\ExternalIntegrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ModuleController extends Controller
{
    public function __construct(
        protected ExternalIntegrationService $integrationService
    ) {}

    /**
     * List all modules with features.
     */
    public function index(Request $request): JsonResponse
    {
        $projectId = $request->input('project_id', '01924b1e-7f32-7a81-9b12-45e8a1234567');
        $modules = Module::with('features')->where('project_id', $projectId)->get();

        return response()->json([
            'status' => 'success',
            'data' => $modules,
        ]);
    }

    /**
     * Store new module.
     * Guarded: Role TL/PM only, and project must be REGISTERED in D-1.
     */
    public function store(Request $request): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        // Role Guard: Only TL or PM can create new modules
        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang membuat modul baru.',
            ], 403);
        }

        $validated = $request->validate([
            'project_id' => ['required', 'string'],
            'code' => ['required', 'string', 'unique:modules,code'],
            'name' => ['required', 'string'],
            'description' => ['nullable', 'string'],
            'target_deadline' => ['nullable', 'date'],
        ]);

        // D-1 Guard Check: Status REGISTERED (fail-closed 503 if upstream unreachable)
        $guard = $this->integrationService->guardD1ProjectStatus($validated['project_id'], $request->bearerToken());
        if (!$guard['allowed']) {
            return response()->json([
                'status' => 'error',
                'code' => $guard['code'] ?? 'PROJECT_NOT_REGISTERED',
                'message' => $guard['message'],
            ], $guard['httpStatus'] ?? 422);
        }

        $module = Module::create($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Modul berhasil dibuat.',
            'data' => $module,
        ], 201);
    }

    /**
     * Store new feature under a module.
     * Guarded: Role TL/PM only, and parent module project must be REGISTERED.
     */
    public function storeFeature(Request $request, string $moduleId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        // Role Guard: Only TL or PM can add new features
        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang menambahkan fitur baru.',
            ], 403);
        }

        $module = Module::findOrFail($moduleId);

        // D-1 Guard Check: Module's project must be REGISTERED (fail-closed 503 if upstream unreachable)
        $guard = $this->integrationService->guardD1ProjectStatus($module->project_id, $request->bearerToken());
        if (!$guard['allowed']) {
            return response()->json([
                'status' => 'error',
                'code' => $guard['code'] ?? 'PROJECT_NOT_REGISTERED',
                'message' => $guard['message'],
            ], $guard['httpStatus'] ?? 422);
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'unique:features,code'],
            'name' => ['required', 'string'],
            'description' => ['nullable', 'string'],
        ]);

        $feature = $module->features()->create($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Fitur berhasil dibuat.',
            'data' => $feature,
        ], 201);
    }

    /**
     * Seed modules from E-3 approved baselineItems (GET /projects/{projectId}/planning-references).
     * Fail-closed 503 if E-3 is unreachable.
     */
    public function seedFromBaseline(Request $request, string $projectId): JsonResponse
    {
        $authUser = $request->attributes->get('auth_user');
        $userRole = $authUser['role'] ?? null;

        if (!in_array($userRole, ['TECHNICAL_LEAD', 'PROJECT_MANAGER'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Hanya peran Technical Lead dan Project Manager yang berwenang melakukan seed modul dari baseline E-3.',
            ], 403);
        }

        $refs = $this->integrationService->getE3PlanningReferences($projectId, $request->bearerToken());
        if (!$refs['success']) {
            return response()->json([
                'status' => 'error',
                'code' => $refs['code'] ?? 'UPSTREAM_UNAVAILABLE',
                'message' => $refs['message'] ?? 'Gagal mengambil planning-references dari Modul E-3.',
            ], $refs['status'] ?? 503);
        }

        $payload = $refs['data'] ?? [];
        $baselineId = $payload['baselineId'] ?? null;
        $baselineVersion = $payload['baselineVersion'] ?? null;
        $baselineItems = $payload['baselineItems'] ?? [];

        if (empty($baselineId) || !is_array($baselineItems) || count($baselineItems) === 0) {
            return response()->json([
                'status' => 'error',
                'code' => 'BASELINE_NOT_APPROVED',
                'message' => 'Belum ada baseline APPROVED atau baselineItems pada Modul E-3 untuk proyek ini.',
            ], 422);
        }

        $modules = DB::transaction(function () use ($projectId, $baselineId, $baselineItems) {
            $seeded = [];
            foreach ($baselineItems as $index => $item) {
                $itemId = (string) ($item['baselineItemId'] ?? '');
                $itemName = (string) ($item['name'] ?? '');
                $itemType = strtoupper((string) ($item['type'] ?? 'SCOPE'));

                if ($itemId === '' || $itemName === '') {
                    continue;
                }

                $suffix = strtoupper(substr(str_replace('-', '', $itemId), -6));
                $code = "BL-{$baselineId}-{$suffix}";

                $module = Module::updateOrCreate(
                    [
                        'project_id' => $projectId,
                        'baseline_item_id' => $itemId,
                    ],
                    [
                        'baseline_id' => (string) $baselineId,
                        'baseline_item_type' => $itemType,
                        'code' => $code,
                        'name' => $itemName,
                        'description' => "Seeded from E-3 Baseline #{$baselineId} ({$itemType})",
                    ]
                );

                $seeded[] = $module;
            }

            return $seeded;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Modul berhasil di-seed dari baseline APPROVED Modul E-3.',
            'data' => [
                'projectId' => $projectId,
                'baselineId' => (string) $baselineId,
                'baselineVersion' => $baselineVersion,
                'seededCount' => count($modules),
                'modules' => $modules,
            ],
        ], 201);
    }
}
