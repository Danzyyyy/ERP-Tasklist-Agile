<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    /**
     * Add review_cycle column and unique idempotency guard (task_id, review_cycle, review_type, reviewer_id)
     * to task_review_logs (AU-06 / DEC-20).
     */
    public function up(): void
    {
        Schema::table('task_review_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('task_review_logs', 'review_cycle')) {
                $table->unsignedInteger('review_cycle')->default(1)->after('task_id');
            }
        });

        // Backfill review_cycle deterministically per task so existing rework cycles never collide
        $taskIds = DB::table('task_review_logs')
            ->select('task_id')
            ->distinct()
            ->pluck('task_id');

        foreach ($taskIds as $taskId) {
            $logs = DB::table('task_review_logs')
                ->where('task_id', $taskId)
                ->orderBy('created_at', 'asc')
                ->orderBy('id', 'asc')
                ->get();

            $cycle = 1;
            $seenKeys = [];

            foreach ($logs as $log) {
                $assignedCycle = $cycle;
                while (isset($seenKeys["{$assignedCycle}|{$log->review_type}|{$log->reviewer_id}"])) {
                    $assignedCycle++;
                }
                $seenKeys["{$assignedCycle}|{$log->review_type}|{$log->reviewer_id}"] = true;

                DB::table('task_review_logs')
                    ->where('id', $log->id)
                    ->update(['review_cycle' => $assignedCycle]);

                if ($log->result === 'REJECTED') {
                    $cycle = max($cycle, $assignedCycle) + 1;
                }
            }
        }

        Schema::table('task_review_logs', function (Blueprint $table) {
            $table->unique(
                ['task_id', 'review_cycle', 'review_type', 'reviewer_id'],
                'task_review_logs_idempotency_unique'
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('task_review_logs', function (Blueprint $table) {
            $table->dropUnique('task_review_logs_idempotency_unique');
            $table->dropColumn('review_cycle');
        });
    }
};
