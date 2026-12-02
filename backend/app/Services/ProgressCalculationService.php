<?php

namespace App\Services;

use App\Enums\TaskStatus;
use App\Models\Module;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ProgressCalculationService
{
    /**
     * Calculate deliverable progress via SQL grouped aggregation (p95 < 200ms).
     * Formula F-06 / Q-03: (SUM man-hour of DONE tasks / SUM man-hour of non-cancelled tasks) * 100
     * Includes moduleBreakdown and cancelledTasks per API-K04-01 contract v1.5.
     */
    public function calculateProgress(?string $projectId = null, ?string $moduleId = null): array
    {
        $modulesQuery = Module::query()
            ->select(['id', 'project_id', 'code', 'name'])
            ->orderBy('code');

        if ($moduleId) {
            $modulesQuery->where('id', $moduleId);
        } elseif ($projectId) {
            $modulesQuery->where('project_id', $projectId);
        }

        $modules = $modulesQuery->get();
        $moduleIds = $modules->pluck('id')->all();

        $groupedRows = empty($moduleIds)
            ? collect()
            : DB::table('tasks')
                ->select([
                    'module_id',
                    'status',
                    DB::raw('COUNT(*) as task_count'),
                    DB::raw('COALESCE(SUM(estimated_man_hours), 0) as total_hours'),
                ])
                ->whereIn('module_id', $moduleIds)
                ->groupBy('module_id', 'status')
                ->get()
                ->groupBy('module_id');

        $overallTotalTasks = 0;
        $overallCompletedTasks = 0;
        $overallCancelledTasks = 0;
        $overallTotalHours = 0.0;
        $overallCompletedHours = 0.0;

        $moduleBreakdown = $modules->map(function (Module $module) use (
            $groupedRows,
            &$overallTotalTasks,
            &$overallCompletedTasks,
            &$overallCancelledTasks,
            &$overallTotalHours,
            &$overallCompletedHours
        ) {
            /** @var Collection<int, object> $rows */
            $rows = $groupedRows->get($module->id, collect());
            $summary = $this->summarizeGroupedRows($rows);

            $overallTotalTasks += $summary['totalTasks'];
            $overallCompletedTasks += $summary['completedTasks'];
            $overallCancelledTasks += $summary['cancelledTasks'];
            $overallTotalHours += $summary['totalEstimatedManHours'];
            $overallCompletedHours += $summary['completedManHours'];

            return [
                'moduleId' => $module->id,
                'moduleCode' => $module->code,
                'moduleName' => $module->name,
                'totalTasks' => $summary['totalTasks'],
                'completedTasks' => $summary['completedTasks'],
                'cancelledTasks' => $summary['cancelledTasks'],
                'totalEstimatedManHours' => $summary['totalEstimatedManHours'],
                'completedManHours' => $summary['completedManHours'],
                'progressPercentage' => $summary['progressPercentage'],
            ];
        })->values()->all();

        $overallTotalHoursRounded = round($overallTotalHours, 2);
        $overallCompletedHoursRounded = round($overallCompletedHours, 2);
        $overallProgress = $overallTotalHoursRounded > 0
            ? round(($overallCompletedHoursRounded / $overallTotalHoursRounded) * 100, 2)
            : 0.00;

        return [
            'projectId' => $projectId ?? $modules->first()?->project_id,
            'totalTasks' => $overallTotalTasks,
            'completedTasks' => $overallCompletedTasks,
            'cancelledTasks' => $overallCancelledTasks,
            'totalEstimatedManHours' => $overallTotalHoursRounded,
            'completedManHours' => $overallCompletedHoursRounded,
            'progressPercentage' => $overallProgress,
            'moduleBreakdown' => $moduleBreakdown,
        ];
    }

    /**
     * Aggregate grouped SQL status rows for a single module with divide-by-zero guard.
     *
     * @param Collection<int, object> $rows
     * @return array<string, int|float>
     */
    private function summarizeGroupedRows(Collection $rows): array
    {
        $totalTasks = 0;
        $completedTasks = 0;
        $cancelledTasks = 0;
        $totalHours = 0.0;
        $completedHours = 0.0;

        foreach ($rows as $row) {
            $count = (int) $row->task_count;
            $hours = (float) $row->total_hours;
            $status = (string) $row->status;

            if ($status === TaskStatus::CANCELLED->value) {
                $cancelledTasks += $count;
                continue;
            }

            $totalTasks += $count;
            $totalHours += $hours;

            if ($status === TaskStatus::DONE->value) {
                $completedTasks += $count;
                $completedHours += $hours;
            }
        }

        $totalHoursRounded = round($totalHours, 2);
        $completedHoursRounded = round($completedHours, 2);

        $progressPercentage = $totalHoursRounded > 0
            ? round(($completedHoursRounded / $totalHoursRounded) * 100, 2)
            : 0.00;

        return [
            'totalTasks' => $totalTasks,
            'completedTasks' => $completedTasks,
            'cancelledTasks' => $cancelledTasks,
            'totalEstimatedManHours' => $totalHoursRounded,
            'completedManHours' => $completedHoursRounded,
            'progressPercentage' => $progressPercentage,
        ];
    }
}
