<?php

namespace Database\Seeders;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\DependencyType;
use App\Enums\ReviewResult;
use App\Enums\ReviewType;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Enums\UserRole;
use App\Models\Feature;
use App\Models\Module;
use App\Models\Task;
use App\Models\TaskApproval;
use App\Models\TaskChangeLog;
use App\Models\TaskDependency;
use App\Models\TaskPmChecklist;
use App\Models\TaskReviewLog;
use App\Models\WeeklyCycle;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    private const CANONICAL_PROJECT_ID = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    /**
     * Seed realistic PT Anaheim Nimbus Universal demo dataset idempotently.
     */
    public function run(): void
    {
        $cycle = WeeklyCycle::updateOrCreate(
            [
                'project_id' => self::CANONICAL_PROJECT_ID,
                'cycle_label' => '2026-W49',
            ],
            [
                'start_date' => now()->startOfWeek()->toDateString(),
                'end_date' => now()->endOfWeek()->toDateString(),
                'status' => 'OPEN',
            ]
        );

        // 1. Modules for PT Anaheim Nimbus Universal
        $modCore = Module::updateOrCreate(
            ['code' => 'MOD-E4-CORE'],
            [
                'project_id' => self::CANONICAL_PROJECT_ID,
                'baseline_id' => '301',
                'baseline_item_id' => '01924b1e-7f32-7b01-8c01-111111111111',
                'baseline_item_type' => 'SCOPE',
                'name' => 'Inti Eksekusi Agile & Kanban',
                'description' => 'Hierarki modul-fitur-tugas, papan Kanban 4 kolom, Dual-Approval rilis, dan Two-Gate DoD.',
                'target_deadline' => now()->addDays(21),
            ]
        );

        $modApi = Module::updateOrCreate(
            ['code' => 'MOD-E4-API'],
            [
                'project_id' => self::CANONICAL_PROJECT_ID,
                'baseline_id' => '301',
                'baseline_item_id' => '01924b1e-7f32-7b01-8c01-222222222222',
                'baseline_item_type' => 'SCOPE',
                'name' => 'Integrasi Hulu & Kontrak API Downstream',
                'description' => 'Autentikasi JWT F-1, guard D-1 fail-closed, baseline E-3, referensi SDM F-2, dan API-K04-01/02.',
                'target_deadline' => now()->addDays(25),
            ]
        );

        $modOps = Module::updateOrCreate(
            ['code' => 'MOD-E4-OPS'],
            [
                'project_id' => self::CANONICAL_PROJECT_ID,
                'baseline_id' => '301',
                'baseline_item_id' => '01924b1e-7f32-7b01-8c01-333333333333',
                'baseline_item_type' => 'TIMELINE',
                'name' => 'Tata Kelola Siklus, UAT & Operasional',
                'description' => 'Weekly rollover, perubahan aktif MoM D-3, verifikasi UAT, dan dokumentasi rilis.',
                'target_deadline' => now()->addDays(28),
            ]
        );

        // Features
        $ftrCore = Feature::updateOrCreate(
            ['code' => 'FTR-K04-01'],
            [
                'module_id' => $modCore->id,
                'name' => 'Hierarki & State Machine 4 Status',
                'description' => 'Pengelolaan status TODO, IN_PROGRESS, IN_REVIEW, DONE, dan CANCELLED.',
            ]
        );

        $ftrApproval = Feature::updateOrCreate(
            ['code' => 'FTR-K04-03'],
            [
                'module_id' => $modCore->id,
                'name' => 'Dual-Approval & Definition of Done',
                'description' => 'Gerbang persetujuan TL & PM serta ceklis PM 3 sub-item.',
            ]
        );

        $ftrApi = Feature::updateOrCreate(
            ['code' => 'FTR-K04-07'],
            [
                'module_id' => $modApi->id,
                'name' => 'API Kontrak E-5, D-3, dan D-4',
                'description' => 'Penyediaan deliverable-progress (API-K04-01) dan daftar tugas proyek (API-K04-02).',
            ]
        );

        $ftrOps = Feature::updateOrCreate(
            ['code' => 'FTR-K04-09'],
            [
                'module_id' => $modOps->id,
                'name' => 'Weekly Rollover & Audit Trail MoM',
                'description' => 'Penutupan siklus mingguan dan log perubahan tugas aktif.',
            ]
        );

        $taskDefs = [
            [
                'task_code' => 'TSK-ANU-001',
                'module_id' => $modCore->id,
                'feature_id' => $ftrCore->id,
                'title' => 'Skema Database UUID v7 & Enum 4 Status',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::HIGH,
                'estimated_man_hours' => 12.0,
                'actual_man_hours' => 11.5,
                'target_deadline' => now()->addDays(5),
                'started_at' => now()->subDays(4),
                'completed_at' => now()->subDays(1),
                'status' => TaskStatus::DONE,
                'is_pm_verified' => true,
                'is_tl_signed' => true,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01',
                'assignee_name' => 'Haekal Khadafy',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-002',
                'module_id' => $modCore->id,
                'feature_id' => $ftrApproval->id,
                'title' => 'Gerbang Dual-Approval TL & PM dengan E-3 Readiness',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::HIGH,
                'estimated_man_hours' => 10.0,
                'actual_man_hours' => 9.5,
                'target_deadline' => now()->addDays(6),
                'started_at' => now()->subDays(3),
                'completed_at' => now()->subHours(6),
                'status' => TaskStatus::DONE,
                'is_pm_verified' => true,
                'is_tl_signed' => true,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a02',
                'assignee_name' => 'Rama Sadea Putra',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-003',
                'module_id' => $modApi->id,
                'feature_id' => $ftrApi->id,
                'title' => 'Verifikasi JWT HS256 Lokal F-1 & Guard D-1 Fail-Closed',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::HIGH,
                'estimated_man_hours' => 8.0,
                'actual_man_hours' => 8.0,
                'target_deadline' => now()->addDays(7),
                'started_at' => now()->subDays(2),
                'completed_at' => now()->subHours(2),
                'status' => TaskStatus::DONE,
                'is_pm_verified' => true,
                'is_tl_signed' => true,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a03',
                'assignee_name' => 'Muhammad Yafi Nasrulloh',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-004',
                'module_id' => $modApi->id,
                'feature_id' => $ftrApi->id,
                'title' => 'Endpoint API-K04-01 & API-K04-02 Kontrak v1.5',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 8.0,
                'actual_man_hours' => 7.0,
                'target_deadline' => now()->addDays(8),
                'started_at' => now()->subDays(1),
                'status' => TaskStatus::IN_REVIEW,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01',
                'assignee_name' => 'Haekal Khadafy',
                'reviewer_id' => '01926df4-0001-7000-8000-000000000001',
                'reviewer_name' => 'Fauzan (TL)',
                'tester_id' => '01926df4-0004-7000-8000-000000000004',
                'tester_name' => 'Valdric (QA)',
                'released' => true,
                'stage1_passed' => true,
            ],
            [
                'task_code' => 'TSK-ANU-005',
                'module_id' => $modOps->id,
                'feature_id' => $ftrOps->id,
                'title' => 'Penyusunan Dokumen SOP Serah Terima Sprint',
                'task_type' => TaskType::ADMINISTRATIVE,
                'complexity_weight' => ComplexityWeight::LOW,
                'estimated_man_hours' => 4.0,
                'actual_man_hours' => 3.5,
                'target_deadline' => now()->addDays(9),
                'started_at' => now()->subHours(18),
                'status' => TaskStatus::IN_REVIEW,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a04',
                'assignee_name' => 'Nayara Christony Paul Barriga',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-006',
                'module_id' => $modCore->id,
                'feature_id' => $ftrCore->id,
                'title' => 'Interceptor Dependensi HARD_BLOCK & WARNING di Kanban',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 6.0,
                'actual_man_hours' => 3.0,
                'target_deadline' => now()->addDays(10),
                'started_at' => now()->subHours(10),
                'status' => TaskStatus::IN_PROGRESS,
                'is_rework' => true,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a02',
                'assignee_name' => 'Rama Sadea Putra',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-007',
                'module_id' => $modApi->id,
                'feature_id' => $ftrApi->id,
                'title' => 'Integrasi Dropdown Assignee Modul SDM F-2',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 6.0,
                'actual_man_hours' => 2.5,
                'target_deadline' => now()->addDays(11),
                'started_at' => now()->subHours(6),
                'status' => TaskStatus::IN_PROGRESS,
                'assignee_id' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a05',
                'assignee_name' => 'Fadhilah Aditya Ahmad',
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-008',
                'module_id' => $modOps->id,
                'feature_id' => $ftrOps->id,
                'title' => 'Konfigurasi Lingkungan Demo 5 Service Terintegrasi',
                'task_type' => TaskType::OPERATIONAL,
                'complexity_weight' => ComplexityWeight::LOW,
                'estimated_man_hours' => 3.5,
                'actual_man_hours' => 0.0,
                'target_deadline' => now()->addDays(12),
                'status' => TaskStatus::TODO,
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-009',
                'module_id' => $modCore->id,
                'feature_id' => $ftrApproval->id,
                'title' => 'Penambahan Ceklis PM Dinamis Per Tugas',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 5.0,
                'actual_man_hours' => 0.0,
                'target_deadline' => now()->addDays(14),
                'status' => TaskStatus::TODO,
                'released' => false,
            ],
            [
                'task_code' => 'TSK-ANU-010',
                'module_id' => $modOps->id,
                'feature_id' => $ftrOps->id,
                'title' => 'Sinkronisasi Jadwal Rapat Evaluasi Mingguan',
                'task_type' => TaskType::OTHER,
                'complexity_weight' => ComplexityWeight::LOW,
                'estimated_man_hours' => 2.0,
                'actual_man_hours' => 0.0,
                'target_deadline' => now()->addDays(15),
                'status' => TaskStatus::TODO,
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-011',
                'module_id' => $modApi->id,
                'feature_id' => $ftrApi->id,
                'title' => 'Optimasi Query Agregasi Progres < 200ms p95',
                'task_type' => TaskType::DEVELOPMENT,
                'complexity_weight' => ComplexityWeight::MEDIUM,
                'estimated_man_hours' => 4.5,
                'actual_man_hours' => 0.0,
                'target_deadline' => now()->addDays(16),
                'status' => TaskStatus::TODO,
                'released' => true,
            ],
            [
                'task_code' => 'TSK-ANU-012',
                'module_id' => $modOps->id,
                'feature_id' => $ftrOps->id,
                'title' => 'Ekspor Laporan Legacy CSV (Dibatalkan via MoM D-3)',
                'task_type' => TaskType::OTHER,
                'complexity_weight' => ComplexityWeight::LOW,
                'estimated_man_hours' => 4.0,
                'actual_man_hours' => 0.0,
                'target_deadline' => now()->addDays(18),
                'status' => TaskStatus::CANCELLED,
                'released' => true,
            ],
        ];

        $createdTasks = [];

        foreach ($taskDefs as $def) {
            $released = $def['released'];
            $stage1Passed = $def['stage1_passed'] ?? false;
            unset($def['released'], $def['stage1_passed']);

            $task = Task::updateOrCreate(
                ['task_code' => $def['task_code']],
                array_merge($def, [
                    'weekly_cycle_id' => $cycle->id,
                    'description' => "Deliverable PT Anaheim Nimbus Universal: {$def['title']}.",
                    'created_by' => 'Tubagus M. Wildan (PM)',
                ])
            );

            TaskApproval::updateOrCreate(
                ['task_id' => $task->id, 'role' => UserRole::TECHNICAL_LEAD->value],
                [
                    'status' => ApprovalStatus::APPROVED,
                    'approver_id' => '01926df4-0001-7000-8000-000000000001',
                    'approver_name' => 'Fauzan (TL)',
                    'actioned_at' => now()->subDays(3),
                ]
            );

            TaskApproval::updateOrCreate(
                ['task_id' => $task->id, 'role' => UserRole::PROJECT_MANAGER->value],
                [
                    'status' => $released ? ApprovalStatus::APPROVED : ApprovalStatus::PENDING,
                    'approver_id' => $released ? '01926df4-0002-7000-8000-000000000002' : null,
                    'approver_name' => $released ? 'Tubagus M. Wildan (PM)' : null,
                    'actioned_at' => $released ? now()->subDays(3) : null,
                ]
            );

            $checked = $task->status === TaskStatus::DONE;
            foreach (TaskPmChecklist::DEFAULT_ITEMS as $key => $label) {
                TaskPmChecklist::updateOrCreate(
                    ['task_id' => $task->id, 'item_key' => $key],
                    [
                        'label' => $label,
                        'is_checked' => $checked,
                        'checked_by' => $checked ? 'Tubagus M. Wildan (PM)' : null,
                        'checked_at' => $checked ? now()->subHours(5) : null,
                    ]
                );
            }

            if ($stage1Passed && $task->reviewLogs()->count() === 0) {
                TaskReviewLog::create([
                    'task_id' => $task->id,
                    'review_type' => ReviewType::CODE_REVIEW,
                    'result' => ReviewResult::PASSED,
                    'reviewer_id' => '01926df4-0001-7000-8000-000000000001',
                    'reviewer_name' => 'Fauzan (TL)',
                    'notes' => 'Kontrak camelCase API-K04-01 & API-K04-02 sudah sesuai v1.5.',
                ]);
            }

            $createdTasks[$task->task_code] = $task;
        }

        // Dependencies (HARD_BLOCK + WARNING)
        TaskDependency::firstOrCreate(
            [
                'task_id' => $createdTasks['TSK-ANU-011']->id,
                'prerequisite_task_id' => $createdTasks['TSK-ANU-004']->id,
            ],
            ['dependency_type' => DependencyType::HARD_BLOCK]
        );

        TaskDependency::firstOrCreate(
            [
                'task_id' => $createdTasks['TSK-ANU-008']->id,
                'prerequisite_task_id' => $createdTasks['TSK-ANU-007']->id,
            ],
            ['dependency_type' => DependencyType::WARNING]
        );

        // MoM D-3 Change Log for cancelled task
        if ($createdTasks['TSK-ANU-012']->changeLogs()->count() === 0) {
            TaskChangeLog::create([
                'task_id' => $createdTasks['TSK-ANU-012']->id,
                'action_type' => 'CANCELLED',
                'mom_reference_id' => 'MOM-D3-2026-1128',
                'reason' => 'Dibatalkan sesuai keputusan MoM D-3 karena digantikan API-K04-02.',
                'old_values' => ['status' => 'TODO'],
                'new_values' => ['status' => 'CANCELLED'],
                'changed_by_id' => '01926df4-0002-7000-8000-000000000002',
                'changed_by_name' => 'Tubagus M. Wildan (PM)',
            ]);
        }
    }
}
