<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const CANONICAL_PROJECT_ID = '01924b1e-7f32-7a81-9b12-45e8a1234567';

    private const LEGACY_PROJECT_IDS = [
        'PROJ-ERP-01',
        'PRJ-001',
    ];

    /**
     * Move any remaining legacy project_id modules (and weekly_cycles) to the canonical UUID v7 projectId.
     * Tasks remain linked through module_id without individual mutation.
     */
    public function up(): void
    {
        if (Schema::hasTable('modules')) {
            DB::table('modules')
                ->whereIn('project_id', self::LEGACY_PROJECT_IDS)
                ->update([
                    'project_id' => self::CANONICAL_PROJECT_ID,
                    'updated_at' => now(),
                ]);
        }

        if (Schema::hasTable('weekly_cycles')) {
            $legacyCycles = DB::table('weekly_cycles')
                ->whereIn('project_id', self::LEGACY_PROJECT_IDS)
                ->get();

            foreach ($legacyCycles as $cycle) {
                $existsCanonical = DB::table('weekly_cycles')
                    ->where('project_id', self::CANONICAL_PROJECT_ID)
                    ->where('cycle_label', $cycle->cycle_label)
                    ->exists();

                if (!$existsCanonical) {
                    DB::table('weekly_cycles')
                        ->where('id', $cycle->id)
                        ->update([
                            'project_id' => self::CANONICAL_PROJECT_ID,
                            'updated_at' => now(),
                        ]);
                }
            }
        }
    }

    /**
     * One-way canonical data migration: do not restore revoked legacy project IDs on rollback.
     */
    public function down(): void
    {
        // Intentionally left as a safe no-op.
    }
};
