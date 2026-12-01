<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Disable transactional wrapping so SQLite honors PRAGMA foreign_keys = OFF during table rebuild.
     */
    public $withinTransaction = false;

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Prevent SQLite table rebuild from cascading deletes to child tables (task_approvals, etc.)
        Schema::disableForeignKeyConstraints();

        try {
            // Drop legacy enum CHECK constraint first (required for SQLite before updating status values)
            Schema::table('tasks', function (Blueprint $table) {
                $table->string('status', 32)->default('TODO')->change();
            });

            Schema::table('tasks', function (Blueprint $table) {
                $table->string('task_type', 32)->default('DEVELOPMENT')->after('description');
                $table->boolean('is_rework')->default(false)->after('status');
                $table->timestamp('started_at')->nullable()->after('target_deadline');
                $table->timestamp('completed_at')->nullable()->after('started_at');
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }

        // Map legacy 6-status records into canonical 4-status workflow
        DB::table('tasks')
            ->whereIn('status', ['DRAFT', 'RELEASED'])
            ->update(['status' => 'TODO']);

        DB::table('tasks')
            ->where('status', 'DEVELOPMENT')
            ->update([
                'status' => 'IN_PROGRESS',
                'started_at' => DB::raw('COALESCE(started_at, updated_at, created_at)'),
            ]);

        DB::table('tasks')
            ->whereIn('status', ['CODE_REVIEW', 'TESTING'])
            ->update([
                'status' => 'IN_REVIEW',
                'started_at' => DB::raw('COALESCE(started_at, updated_at, created_at)'),
            ]);

        DB::table('tasks')
            ->where('status', 'DONE')
            ->update([
                'started_at' => DB::raw('COALESCE(started_at, created_at)'),
                'completed_at' => DB::raw('COALESCE(completed_at, tl_signed_at, updated_at, created_at)'),
            ]);

        Schema::create('task_pm_checklists', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('task_id')->constrained('tasks')->onDelete('cascade');
            $table->string('item_key', 64);
            $table->string('label', 255);
            $table->boolean('is_checked')->default(false);
            $table->string('checked_by')->nullable();
            $table->timestamp('checked_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['task_id', 'item_key']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('task_pm_checklists');

        // Restore legacy status mapping before restoring column defaults
        $todoTasks = DB::table('tasks')->where('status', 'TODO')->pluck('id');
        foreach ($todoTasks as $taskId) {
            $approvedRoles = DB::table('task_approvals')
                ->where('task_id', $taskId)
                ->where('status', 'APPROVED')
                ->pluck('role')
                ->all();

            $isReleased = in_array('TECHNICAL_LEAD', $approvedRoles, true)
                && in_array('PROJECT_MANAGER', $approvedRoles, true);

            DB::table('tasks')
                ->where('id', $taskId)
                ->update(['status' => $isReleased ? 'RELEASED' : 'DRAFT']);
        }

        DB::table('tasks')->where('status', 'IN_PROGRESS')->update(['status' => 'DEVELOPMENT']);
        DB::table('tasks')->where('status', 'IN_REVIEW')->update(['status' => 'CODE_REVIEW']);
        DB::table('tasks')->where('status', 'CANCELLED')->update(['status' => 'DRAFT']);

        Schema::disableForeignKeyConstraints();
        try {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn(['task_type', 'is_rework', 'started_at', 'completed_at']);
                $table->string('status', 32)->default('DRAFT')->change();
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }
};
