<?php

namespace App\Http\Controllers\Api\v1;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Services\ProgressCalculationService;
use Illuminate\Http\JsonResponse;

class ProgressController extends Controller
{
    public function __construct(
        protected ProgressCalculationService $progressService
    ) {}

    /**
     * Get deliverable progress for a given project (API-K04-01 v1.5).
     * Consumed by E-5, D-3, D-4 modules.
     */
    public function getDeliverableProgress(string $projectId): JsonResponse
    {
        $metrics = $this->progressService->calculateProgress(projectId: $projectId);

        return response()->json([
            'status' => 'success',
            'message' => 'Progres deliverable proyek berhasil dihitung.',
            'data' => $metrics,
        ]);
    }

    /**
     * Get progress for a specific module.
     */
    public function getModuleProgress(string $moduleId): JsonResponse
    {
        $module = Module::findOrFail($moduleId);
        $metrics = $this->progressService->calculateProgress(
            projectId: $module->project_id,
            moduleId: $moduleId
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Progres modul berhasil dihitung.',
            'data' => $metrics,
        ]);
    }
}
