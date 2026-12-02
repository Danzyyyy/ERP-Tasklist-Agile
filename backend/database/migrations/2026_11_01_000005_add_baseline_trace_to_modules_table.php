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
            $table->string('baseline_id', 64)->nullable()->after('project_id');
            $table->string('baseline_item_id', 64)->nullable()->after('baseline_id');
            $table->string('baseline_item_type', 32)->nullable()->after('baseline_item_id');

            $table->unique(['project_id', 'baseline_item_id'], 'modules_project_baseline_item_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            $table->dropUnique('modules_project_baseline_item_unique');
            $table->dropColumn(['baseline_id', 'baseline_item_id', 'baseline_item_type']);
        });
    }
};
