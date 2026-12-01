<?php

namespace App\Http\Requests;

use App\Enums\ReviewResult;
use App\Enums\ReviewType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Validator;

class ReviewLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'review_type' => ['required', new Enum(ReviewType::class)],
            'result' => ['required', new Enum(ReviewResult::class)],
            'notes' => ['required_if:result,REJECTED', 'nullable', 'string'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($this->input('result') === ReviewResult::REJECTED->value) {
                $notes = trim((string) $this->input('notes', ''));
                if ($notes === '') {
                    $validator->errors()->add('notes', 'Catatan temuan wajib diisi saat menolak (REJECTED) hasil peninjauan.');
                }
            }
        });
    }
}
