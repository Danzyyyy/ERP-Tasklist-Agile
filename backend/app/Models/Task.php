<?php

namespace App\Models;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\TaskType;
use App\Enums\UserRole;
use App\Models\Traits\HasUuidV7;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    use HasFactory, HasUuidV7;

    protected $fillable = [
        'module_id',
        'feature_id',
        'weekly_cycle_id',
        'task_code',
        'title',
        'description',
        'task_type',
        'complexity_weight',
        'estimated_man_hours',
        'actual_man_hours',
        'target_deadline',
        'started_at',
        'completed_at',
        'status',
        'is_rework',
        'rollover_count',
        'is_pm_verified',
        'pm_verified_at',
        'pm_verified_by',
        'is_tl_signed',
        'tl_signed_at',
        'tl_signed_by',
        'assignee_id',
        'assignee_name',
        'reviewer_id',
        'reviewer_name',
        'tester_id',
        'tester_name',
        'created_by',
    ];

    protected $casts = [
        'task_type' => TaskType::class,
        'complexity_weight' => ComplexityWeight::class,
        'status' => TaskStatus::class,
        'estimated_man_hours' => 'decimal:2',
        'actual_man_hours' => 'decimal:2',
        'target_deadline' => 'datetime',
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
        'is_rework' => 'boolean',
        'rollover_count' => 'integer',
        'is_pm_verified' => 'boolean',
        'pm_verified_at' => 'datetime',
        'is_tl_signed' => 'boolean',
        'tl_signed_at' => 'datetime',
    ];

    protected $appends = [
        'releaseState',
    ];

    /**
     * Derived release phase inside TODO based on task_approvals (DRAFT | RELEASED | REJECTED).
     */
    public function getReleaseStateAttribute(): string
    {
        $approvals = $this->relationLoaded('approvals')
            ? $this->approvals
            : $this->approvals()->get();

        if ($approvals->isEmpty()) {
            return 'DRAFT';
        }

        $hasRejection = $approvals->contains(fn (TaskApproval $a) => $a->status === ApprovalStatus::REJECTED);
        if ($hasRejection) {
            return 'REJECTED';
        }

        $tlApproved = $approvals->firstWhere('role', UserRole::TECHNICAL_LEAD->value)?->status === ApprovalStatus::APPROVED;
        $pmApproved = $approvals->firstWhere('role', UserRole::PROJECT_MANAGER->value)?->status === ApprovalStatus::APPROVED;

        return ($tlApproved && $pmApproved) ? 'RELEASED' : 'DRAFT';
    }

    public function isReleased(): bool
    {
        return $this->releaseState === 'RELEASED';
    }

    /**
     * @return array<int, \App\Enums\ReviewType>
     */
    public function expectedReviewStages(): array
    {
        return ($this->task_type ?? TaskType::DEVELOPMENT)->reviewStages();
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function feature(): BelongsTo
    {
        return $this->belongsTo(Feature::class);
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(TaskApproval::class);
    }

    public function pmChecklists(): HasMany
    {
        return $this->hasMany(TaskPmChecklist::class);
    }

    public function reviewLogs(): HasMany
    {
        return $this->hasMany(TaskReviewLog::class)->orderBy('created_at', 'desc');
    }

    public function dependencies(): HasMany
    {
        return $this->hasMany(TaskDependency::class, 'task_id');
    }

    public function prerequisiteFor(): HasMany
    {
        return $this->hasMany(TaskDependency::class, 'prerequisite_task_id');
    }

    public function weeklyCycle(): BelongsTo
    {
        return $this->belongsTo(WeeklyCycle::class, 'weekly_cycle_id');
    }

    public function changeLogs(): HasMany
    {
        return $this->hasMany(TaskChangeLog::class)->orderBy('created_at', 'desc')->orderBy('id', 'desc');
    }
}
