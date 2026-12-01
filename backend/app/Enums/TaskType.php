<?php

namespace App\Enums;

enum TaskType: string
{
    case DEVELOPMENT = 'DEVELOPMENT';
    case OPERATIONAL = 'OPERATIONAL';
    case ADMINISTRATIVE = 'ADMINISTRATIVE';
    case OTHER = 'OTHER';

    /**
     * Ordered IN_REVIEW sub-stages for this taskType.
     *
     * @return array<int, ReviewType>
     */
    public function reviewStages(): array
    {
        return match ($this) {
            self::DEVELOPMENT => [ReviewType::CODE_REVIEW, ReviewType::QA_TESTING],
            self::OPERATIONAL, self::ADMINISTRATIVE, self::OTHER => [
                ReviewType::RESULT_REVIEW,
                ReviewType::ACCEPTANCE_REVIEW,
            ],
        };
    }
}
