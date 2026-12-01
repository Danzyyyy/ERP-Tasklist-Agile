<?php

namespace App\Models;

use App\Models\Traits\HasUuidV7;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskChangeLog extends Model
{
    use HasFactory, HasUuidV7;

    protected $fillable = [
        'task_id',
        'action_type',
        'mom_reference_id',
        'reason',
        'old_values',
        'new_values',
        'changed_by_id',
        'changed_by_name',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }
}
