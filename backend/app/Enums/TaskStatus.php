<?php

namespace App\Enums;

enum TaskStatus: string
{
    case TODO = 'TODO';
    case IN_PROGRESS = 'IN_PROGRESS';
    case IN_REVIEW = 'IN_REVIEW';
    case DONE = 'DONE';
    case CANCELLED = 'CANCELLED';

    public function isBoardColumn(): bool
    {
        return in_array($this, [
            self::TODO,
            self::IN_PROGRESS,
            self::IN_REVIEW,
            self::DONE,
        ], true);
    }
}
