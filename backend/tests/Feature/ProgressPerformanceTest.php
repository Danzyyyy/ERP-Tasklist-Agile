<?php

namespace Tests\Feature;

use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Models\Module;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProgressPerformanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_deliverable_progress_query_p95_is_under_200ms_with_200_seeded_tasks(): void
    {
        $projectId = '01924b1e-7f32-7a81-9b12-45e8a1234567';
        $statuses = [
            TaskStatus::TODO->value,
            TaskStatus::IN_PROGRESS->value,
            TaskStatus::IN_REVIEW->value,
            TaskStatus::DONE->value,
            TaskStatus::CANCELLED->value,
        ];

        $modules = [];
        for ($m = 1; $m <= 5; $m++) {
            $modules[] = Module::create([
                'project_id' => $projectId,
                'code' => "MOD-PERF-0{$m}",
                'name' => "Performance Module {$m}",
            ]);
        }

        $now = now();
        $rows = [];
        for ($i = 1; $i <= 200; $i++) {
            $module = $modules[$i % 5];
            $rows[] = [
                'id' => (string) Str::uuid7(),
                'module_id' => $module->id,
                'task_code' => sprintf('TSK-PERF-%04d', $i),
                'title' => "Benchmark Task {$i}",
                'task_type' => TaskType::DEVELOPMENT->value,
                'complexity_weight' => ComplexityWeight::MEDIUM->value,
                'estimated_man_hours' => 4.0,
                'actual_man_hours' => 2.0,
                'target_deadline' => $now->copy()->addDays(5),
                'status' => $statuses[$i % count($statuses)],
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
        Task::insert($rows);

        $jwt = $this->authTokenForRole('TL');

        // Warm-up call
        $this->withHeader('Authorization', "Bearer {$jwt}")
            ->getJson("/api/v1/projects/{$projectId}/deliverable-progress")
            ->assertStatus(200);

        $durationsMs = [];
        for ($run = 0; $run < 30; $run++) {
            $start = hrtime(true);
            $res = $this->withHeader('Authorization', "Bearer {$jwt}")
                ->getJson("/api/v1/projects/{$projectId}/deliverable-progress");
            $elapsedMs = (hrtime(true) - $start) / 1_000_000;
            $res->assertStatus(200);
            $durationsMs[] = $elapsedMs;
        }

        sort($durationsMs);
        $p95Index = (int) ceil(0.95 * count($durationsMs)) - 1;
        $p95Ms = $durationsMs[$p95Index];

        $this->assertLessThan(
            200.0,
            $p95Ms,
            sprintf('Expected deliverable-progress p95 < 200ms, measured %.2fms', $p95Ms)
        );
    }
}
