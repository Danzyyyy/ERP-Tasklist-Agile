<?php

namespace App\Http\Requests;

use App\Enums\ComplexityWeight;
use App\Enums\TaskType;
use App\Models\Module;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Validator;

class StoreTaskRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'module_id' => ['required', 'uuid', 'exists:modules,id'],
            'feature_id' => ['nullable', 'uuid', 'exists:features,id'],
            'task_code' => ['required', 'string', 'max:50', 'unique:tasks,task_code'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'task_type' => ['sometimes', new Enum(TaskType::class)],
            'complexity_weight' => ['required', new Enum(ComplexityWeight::class)],
            'estimated_man_hours' => ['required', 'numeric', 'min:0.5'],
            'actual_man_hours' => ['nullable', 'numeric', 'min:0'],
            'target_deadline' => ['required', 'date'],
            'deliverable_target_date' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'estimated_man_hours.min' => 'Estimasi man-hours minimal 0,5 jam.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->has('target_deadline')) {
                return;
            }

            $rawDeadline = $this->input('target_deadline');
            if (!$rawDeadline) {
                return;
            }

            $dueDate = Carbon::parse($rawDeadline)->startOfDay();
            if ($dueDate->lt(now()->startOfDay())) {
                $validator->errors()->add('target_deadline', 'Batas waktu tugas tidak boleh berada di masa lalu.');
                return;
            }

            $refTarget = $this->input('deliverable_target_date');
            if (!$refTarget && $this->filled('module_id')) {
                $refTarget = Module::find($this->input('module_id'))?->target_deadline;
            }

            if ($refTarget) {
                $refDate = Carbon::parse($refTarget)->startOfDay();
                $maxDueDate = $refDate->copy()->subDay();
                if ($dueDate->gt($maxDueDate)) {
                    $validator->errors()->add(
                        'target_deadline',
                        "Batas waktu tugas wajib paling lambat H-1 ({$maxDueDate->toDateString()}), yaitu 1 hari kalender sebelum target ({$refDate->toDateString()})."
                    );
                }
            }
        });
    }
}
