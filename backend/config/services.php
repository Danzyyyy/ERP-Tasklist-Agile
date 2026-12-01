<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Modul Eksternal ERP PT. Anaheim Nimbus Universal
    |--------------------------------------------------------------------------
    */
    'f1' => [
        'url' => env('F1_SERVICE_URL', 'http://127.0.0.1:4010'),
        'jwt_secret' => env('F1_JWT_SECRET'),
    ],

    'd1' => [
        'url' => env('D1_SERVICE_URL', 'http://127.0.0.1:3000/api/v1'),
        'enforce_guard' => env('D1_ENFORCE_GUARD', true),
    ],

    'e3' => [
        'url' => env('E3_SERVICE_URL', 'http://127.0.0.1:8000/api/v1'),
        'token' => env('E3_SERVICE_TOKEN', 'mock_tl'),
    ],

    'f2' => [
        'url' => env('F2_SERVICE_URL', 'http://127.0.0.1:8080/api/v1'),
        'token' => env('F2_SERVICE_TOKEN'),
    ],

];
