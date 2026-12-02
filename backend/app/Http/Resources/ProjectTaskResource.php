<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectTaskResource extends JsonResource
{
    /**
     * Transform the task model into the canonical camelCase API-K04-02 contract (v1.5).
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'taskId' => $this->id,
            'projectId' => $this->module?->project_id,
            'moduleId' => $this->module_id,
            'moduleCode' => $this->module?->code,
            'moduleName' => $this->module?->name,
            'featureId' => $this->feature_id,
            'featureCode' => $this->feature?->code,
            'featureName' => $this->feature?->name,
            'taskCode' => $this->task_code,
            'title' => $this->title,
            'description' => $this->description,
            'taskType' => $this->task_type?->value ?? 'DEVELOPMENT',
            'complexityWeight' => $this->complexity_weight?->value ?? 'MEDIUM',
            'estimatedManHours' => round((float) $this->estimated_man_hours, 2),
            'targetDeadline' => $this->target_deadline?->toIso8601String(),
            'startedAt' => $this->started_at?->toIso8601String(),
            'completedAt' => $this->completed_at?->toIso8601String(),
            'status' => $this->status?->value,
            'releaseState' => $this->releaseState,
            'isRework' => (bool) $this->is_rework,
            'assigneeId' => $this->assignee_id,
            'assigneeName' => $this->assignee_name,
            'reviewerId' => $this->reviewer_id,
            'reviewerName' => $this->reviewer_name,
            'testerId' => $this->tester_id,
            'testerName' => $this->tester_name,
            'isPmVerified' => (bool) $this->is_pm_verified,
            'isTlSigned' => (bool) $this->is_tl_signed,
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
