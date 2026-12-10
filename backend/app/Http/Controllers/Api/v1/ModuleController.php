<?php

namespace App\Http\Controllers\Api\v1;

use App\Http\Controllers\Controller;
use App\Models\Feature;
use App\Models\Module;
use App\Services\ExternalIntegrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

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
        $baselineVersion = isset($payload['baselineVersion']) && is_numeric($payload['baselineVersion'])
            ? (int) $payload['baselineVersion']
            : null;
        $baselineItems = $payload['baselineItems'] ?? [];

        if (empty($baselineId) || !is_array($baselineItems) || count($baselineItems) === 0) {
            return response()->json([
                'status' => 'error',
                'code' => 'BASELINE_NOT_APPROVED',
                'message' => 'Belum ada baseline APPROVED atau baselineItems pada Modul E-3 untuk proyek ini.',
            ], 422);
        }

        ['seeded' => $modules, 'orphaned' => $orphanedModules] = DB::transaction(function () use ($projectId, $baselineId, $baselineVersion, $baselineItems) {
            $seeded = [];
            $incomingItemIds = [];

            foreach ($baselineItems as $item) {
                $itemId = (string) ($item['baselineItemId'] ?? '');
                $itemName = (string) ($item['name'] ?? '');
                $itemType = strtoupper((string) ($item['type'] ?? 'SCOPE'));
                $itemDescription = isset($item['description']) && trim((string) $item['description']) !== ''
                    ? (string) $item['description']
                    : "Seeded from E-3 Baseline #{$baselineId} ({$itemType})";

                if ($itemId === '' || $itemName === '') {
                    continue;
                }

                $incomingItemIds[] = $itemId;

                $existing = Module::where('project_id', $projectId)
                    ->where('baseline_item_id', $itemId)
                    ->first();

                if ($existing) {
                    $existing->update([
                        'baseline_id' => (string) $baselineId,
                        'baseline_version' => $baselineVersion,
                        'baseline_item_type' => $itemType,
                        'name' => $itemName,
                        'description' => $itemDescription,
                    ]);
                    $module = $existing->fresh();
                } else {
                    $suffix = strtoupper(substr(str_replace('-', '', $itemId), -6));
                    $code = "BL-{$baselineId}-{$suffix}";

                    $module = Module::create([
                        'project_id' => $projectId,
                        'baseline_id' => (string) $baselineId,
                        'baseline_version' => $baselineVersion,
                        'baseline_item_id' => $itemId,
                        'baseline_item_type' => $itemType,
                        'code' => $code,
                        'name' => $itemName,
                        'description' => $itemDescription,
                    ]);
                }

                $seeded[] = $module;
            }

            // Detect orphaned baseline-seeded modules whose baselineItemId was removed in the new revision.
            // Never delete them or touch their tasks; report them for PM review.
            $orphaned = Module::withCount('tasks')
                ->where('project_id', $projectId)
                ->whereNotNull('baseline_item_id')
                ->whereNotIn('baseline_item_id', $incomingItemIds)
                ->get()
                ->map(fn (Module $orphan) => [
                    'id' => $orphan->id,
                    'code' => $orphan->code,
                    'name' => $orphan->name,
                    'baselineId' => $orphan->baseline_id,
                    'baselineItemId' => $orphan->baseline_item_id,
                    'baselineVersion' => $orphan->baseline_version,
                    'lastBaselineVersion' => $orphan->baseline_version,
                    'taskCount' => (int) ($orphan->tasks_count ?? 0),
                ])
                ->values()
                ->all();

            return [
                'seeded' => $seeded,
                'orphaned' => $orphaned,
            ];
        });

        if (count($orphanedModules) > 0) {
            Log::warning('[E-3 Baseline Seed] Modul yatim terdeteksi setelah revisi baseline.', [
                'projectId' => $projectId,
                'baselineId' => (string) $baselineId,
                'baselineVersion' => $baselineVersion,
                'orphanedModules' => $orphanedModules,
            ]);
        }

        $formattedModules = array_map(
            fn (Module $m) => array_merge($m->toArray(), [
                'baselineVersion' => $m->baseline_version,
            ]),
            $modules
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Modul berhasil di-seed dari baseline APPROVED Modul E-3.',
            'data' => [
                'projectId' => $projectId,
                'baselineId' => (string) $baselineId,
                'baselineVersion' => $baselineVersion,
                'seededCount' => count($formattedModules),
                'modules' => $formattedModules,
                'orphanedModules' => $orphanedModules,
            ],
        ], 201);
    }
}
