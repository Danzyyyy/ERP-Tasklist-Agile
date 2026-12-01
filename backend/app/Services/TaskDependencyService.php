<?php

namespace App\Services;

use App\Enums\DependencyType;
use App\Enums\TaskStatus;
use App\Models\Task;
use App\Models\TaskDependency;
use Illuminate\Validation\ValidationException;

class TaskDependencyService
{
    /**
     * Add a prerequisite dependency to a task while preventing self and circular dependencies.
     */
    public function addDependency(Task $task, Task $prerequisite, DependencyType $type): TaskDependency
    {
        if ($task->id === $prerequisite->id) {
            throw ValidationException::withMessages([
                'prerequisite_task_id' => ['Tugas tidak dapat bergantung pada dirinya sendiri.'],
            ]);
        }

        $exists = TaskDependency::where('task_id', $task->id)
            ->where('prerequisite_task_id', $prerequisite->id)
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'prerequisite_task_id' => ['Dependensi terhadap tugas prasyarat ini sudah terdaftar.'],
            ]);
        }

        if ($this->wouldCreateCycle($task->id, $prerequisite->id)) {
            throw ValidationException::withMessages([
                'prerequisite_task_id' => ['Circular dependency terdeteksi dan tidak diperbolehkan.'],
            ]);
        }

        $dependency = TaskDependency::create([
            'task_id' => $task->id,
            'prerequisite_task_id' => $prerequisite->id,
            'dependency_type' => $type,
        ]);

        return $dependency->load('prerequisiteTask');
    }

    /**
     * Check whether adding (taskId -> prerequisiteId) creates a cycle via BFS over existing prerequisites.
     */
    public function wouldCreateCycle(string $taskId, string $prerequisiteId): bool
    {
        $visited = [];
        $queue = [$prerequisiteId];

        while (!empty($queue)) {
            $current = array_shift($queue);
            if ($current === $taskId) {
                return true;
            }
            if (isset($visited[$current])) {
                continue;
            }
            $visited[$current] = true;

            $nextPrereqs = TaskDependency::where('task_id', $current)
                ->pluck('prerequisite_task_id')
                ->all();

            foreach ($nextPrereqs as $nextId) {
                if (!isset($visited[$nextId])) {
                    $queue[] = $nextId;
                }
            }
        }

        return false;
    }

    /**
     * Evaluate unmet prerequisite dependencies when moving a task into IN_PROGRESS.
     *
     * @return array{hardBlocks: array<int, array<string, mixed>>, warnings: array<int, array<string, mixed>>}
     */
    public function evaluateForStart(Task $task): array
    {
        $dependencies = $task->dependencies()->with('prerequisiteTask')->get();
        $hardBlocks = [];
        $warnings = [];

        foreach ($dependencies as $dep) {
            $prereq = $dep->prerequisiteTask;
            if (!$prereq || $prereq->status === TaskStatus::DONE) {
                continue;
            }

            $entry = [
                'dependencyId' => $dep->id,
                'prerequisiteTaskId' => $prereq->id,
                'taskCode' => $prereq->task_code,
                'title' => $prereq->title,
                'status' => $prereq->status?->value,
                'dependencyType' => $dep->dependency_type?->value,
            ];

            if ($dep->dependency_type === DependencyType::HARD_BLOCK) {
                $hardBlocks[] = $entry;
            } else {
                $warnings[] = $entry;
            }
        }

        return [
            'hardBlocks' => $hardBlocks,
            'warnings' => $warnings,
        ];
    }
}
