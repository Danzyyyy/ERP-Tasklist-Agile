<?php

namespace App\Enums;

enum TaskType: string
{
    case DEVELOPMENT = 'DEVELOPMENT';
    case OPERATIONAL = 'OPERATIONAL';
    case ADMINISTRATIVE = 'ADMINISTRATIVE';
    case OTHER = 'OTHER';
}
