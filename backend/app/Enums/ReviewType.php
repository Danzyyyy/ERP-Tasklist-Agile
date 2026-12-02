<?php

namespace App\Enums;

enum ReviewType: string
{
    case CODE_REVIEW = 'CODE_REVIEW';
    case QA_TESTING = 'QA_TESTING';
    case RESULT_REVIEW = 'RESULT_REVIEW';
    case ACCEPTANCE_REVIEW = 'ACCEPTANCE_REVIEW';
}
