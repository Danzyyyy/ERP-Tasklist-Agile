<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('weekly_cycles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('project_id')->index();
            $table->string('cycle_label', 64);
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('status', 24)->default('OPEN');
            $table->timestamp('closed_at')->nullable();
            $table->string('closed_by')->nullable();
            $table->timestamps();

            $table->unique(['project_id', 'cycle_label']);
        });

        Schema::create('task_change_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('task_id')->constrained('tasks')->onDelete('cascade');
            $table->string('action_type', 32);
            $table->string('mom_reference_id', 100)->nullable();
            $table->text('reason');
            $table->json('old_values');
            $table->json('new_values');
            $table->string('changed_by_id');
            $table->string('changed_by_name');
            $table->timestamps();
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignUuid('weekly_cycle_id')
                ->nullable()
                ->after('feature_id')
                ->constrained('weekly_cycles')
                ->nullOnDelete();
            $table->unsignedInteger('rollover_count')->default(0)->after('is_rework');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropConstrainedForeignId('weekly_cycle_id');
                $table->dropColumn('rollover_count');
            });

            Schema::dropIfExists('task_change_logs');
            Schema::dropIfExists('weekly_cycles');
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }
};
