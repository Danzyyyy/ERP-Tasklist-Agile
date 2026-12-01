<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            Schema::table('task_review_logs', function (Blueprint $table) {
                $table->string('review_type', 32)->change();
            });

            DB::table('task_review_logs')
                ->where('review_type', 'TESTING')
                ->update(['review_type' => 'QA_TESTING']);

            Schema::table('tasks', function (Blueprint $table) {
                $table->string('reviewer_id')->nullable()->after('assignee_name');
                $table->string('reviewer_name')->nullable()->after('reviewer_id');
                $table->string('tester_id')->nullable()->after('reviewer_name');
                $table->string('tester_name')->nullable()->after('tester_id');
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            DB::table('task_review_logs')
                ->where('review_type', 'QA_TESTING')
                ->update(['review_type' => 'TESTING']);

            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn(['reviewer_id', 'reviewer_name', 'tester_id', 'tester_name']);
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }
};
