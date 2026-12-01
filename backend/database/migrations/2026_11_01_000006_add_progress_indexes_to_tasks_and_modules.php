<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            $table->index(['project_id', 'code'], 'modules_project_code_idx');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->index(['module_id', 'status'], 'tasks_module_status_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex('tasks_module_status_idx');
        });

        Schema::table('modules', function (Blueprint $table) {
            $table->dropIndex('modules_project_code_idx');
        });
    }
};
