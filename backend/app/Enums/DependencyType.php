<?php

namespace App\Enums;

enum DependencyType: string
{
    case HARD_BLOCK = 'HARD_BLOCK';
    case WARNING = 'WARNING';
}
