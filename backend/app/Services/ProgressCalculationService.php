<?php

namespace App\Services;

use App\Enums\TaskStatus;
use App\Models\Module;
use App\Models\Task;
use Illuminate\Support\Collection;

class ProgressCalculationService
{
    /**
     * Calculate deliverable progress based on formula F-06 / Q-03:
     * (SUM man-hour of DONE tasks / SUM man-hour of non-cancelled deliverable tasks) * 100
     * Includes moduleBreakdown and cancelledTasks per API-K04-01 contract v1.5.
     */
    public function calculateProgress(?string $projectId = null, ?string $moduleId = null): array
    {
        $modulesQuery = Module::query()->orderBy('code');
        if ($moduleId) {
            $modulesQuery->where('id', $moduleId);
        } elseif ($projectId) {
            $modulesQuery->where('project_id', $projectId);
        }

        $modules = $modulesQuery->get();

        $tasksQuery = Task::query();
        if ($moduleId) {
            $tasksQuery->where('module_id', $moduleId);
        } elseif ($projectId) {
            $tasksQuery->whereHas('module', fn ($q) => $q->where('project_id', $projectId));
        }

        $allTasks = $tasksQuery->get();
        $tasksByModule = $allTasks->groupBy('module_id');

        $moduleBreakdown = $modules->map(function (Module $module) use ($tasksByModule) {
            /** @var Collection<int, Task> $moduleTasks */
            $moduleTasks = $tasksByModule->get($module->id, collect());
            $summary = $this->summarizeTasks($moduleTasks);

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

        $overall = $this->summarizeTasks($allTasks);

        return [
            'projectId' => $projectId ?? $modules->first()?->project_id,
            'totalTasks' => $overall['totalTasks'],
            'completedTasks' => $overall['completedTasks'],
            'cancelledTasks' => $overall['cancelledTasks'],
            'totalEstimatedManHours' => $overall['totalEstimatedManHours'],
            'completedManHours' => $overall['completedManHours'],
            'progressPercentage' => $overall['progressPercentage'],
            'moduleBreakdown' => $moduleBreakdown,
        ];
    }

    /**
     * Summarize active (non-cancelled) and cancelled task metrics with divide-by-zero guard.
     *
     * @param Collection<int, Task> $tasks
     * @return array<string, int|float>
     */
    private function summarizeTasks(Collection $tasks): array
    {
        $cancelledTasks = $tasks->where('status', TaskStatus::CANCELLED)->count();
        $activeTasks = $tasks->where('status', '!=', TaskStatus::CANCELLED);

        $totalTasks = $activeTasks->count();
        $completedTasks = $activeTasks->where('status', TaskStatus::DONE)->count();

        $totalEstimatedManHours = (float) $activeTasks->sum('estimated_man_hours');
        $completedManHours = (float) $activeTasks->where('status', TaskStatus::DONE)->sum('estimated_man_hours');

        $progressPercentage = $totalEstimatedManHours > 0
            ? round(($completedManHours / $totalEstimatedManHours) * 100, 2)
            : 0.00;

        return [
            'totalTasks' => $totalTasks,
            'completedTasks' => $completedTasks,
            'cancelledTasks' => $cancelledTasks,
            'totalEstimatedManHours' => round($totalEstimatedManHours, 2),
            'completedManHours' => round($completedManHours, 2),
            'progressPercentage' => $progressPercentage,
        ];
    }
}
