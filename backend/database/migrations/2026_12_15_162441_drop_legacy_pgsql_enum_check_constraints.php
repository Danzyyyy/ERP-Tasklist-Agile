<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Drop legacy PostgreSQL CHECK constraints left behind when tasks.status and
     * task_review_logs.review_type were altered from enum to varchar(32).
     */
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check');
            DB::statement('ALTER TABLE task_review_logs DROP CONSTRAINT IF EXISTS task_review_logs_review_type_check');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Intentionally left as a safe no-op to avoid restoring revoked legacy enum constraints.
    }
};
