<?php

namespace App\Models;

use App\Models\Traits\HasUuidV7;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskPmChecklist extends Model
{
    use HasFactory, HasUuidV7;

    public const DEFAULT_ITEMS = [
        'DELIVERABLE_MATCHES_SCOPE' => 'Hasil sesuai ruang lingkup dan spesifikasi tugas',
        'REVIEW_AND_TEST_PASSED' => 'Seluruh tahap peninjauan dan pengujian telah lulus',
        'DOCUMENTATION_AND_HANDOVER_READY' => 'Dokumentasi dan bukti penyelesaian telah lengkap',
    ];

    protected $fillable = [
        'task_id',
        'item_key',
        'label',
        'is_checked',
        'checked_by',
        'checked_at',
        'notes',
    ];

    protected $casts = [
        'is_checked' => 'boolean',
        'checked_at' => 'datetime',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }
}
