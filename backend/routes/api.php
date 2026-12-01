<?php

use App\Http\Controllers\Api\v1\ApprovalController;
use App\Http\Controllers\Api\v1\AuthController;
use App\Http\Controllers\Api\v1\ExternalProjectController;
use App\Http\Controllers\Api\v1\ModuleController;
use App\Http\Controllers\Api\v1\ProgressController;
use App\Http\Controllers\Api\v1\ReviewController;
use App\Http\Controllers\Api\v1\TaskController;
use App\Http\Controllers\Api\v1\TaskDependencyController;
use App\Http\Controllers\Api\v1\WeeklyCycleController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - Modul E-4 (Tasklist dan Eksekusi Agile)
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function () {

    // Authentication endpoints (F-1 Login)
    Route::post('/auth/login', [AuthController::class, 'login']);

    // Authenticated API Endpoints (Bearer JWT Token with F-1 Claims)
    Route::middleware('jwt.verify')->group(function () {

        // User Profile & F-1 Identity Endpoints
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::get('/identity/accounts/{accountId}', [AuthController::class, 'getAccountIdentity']);
        Route::get('/identitas/akun/{accountId}', [AuthController::class, 'getAccountIdentity']); // Alias Bahasa
        Route::get('/accounts/{accountId}/role', [AuthController::class, 'getAccountRole']);
        Route::get('/akun/{accountId}/peran', [AuthController::class, 'getAccountRole']); // Alias Bahasa

        // Module & Feature Hierarchy
        Route::get('/modules', [ModuleController::class, 'index']);
        Route::post('/modules', [ModuleController::class, 'store']);
        Route::post('/modules/{moduleId}/features', [ModuleController::class, 'storeFeature']);
        Route::post('/projects/{projectId}/modules/seed-from-baseline', [ModuleController::class, 'seedFromBaseline']);

        // Task Management & Hierarchy Tree
        Route::get('/tasks', [TaskController::class, 'index']);
        Route::get('/tasks/hierarchy', [TaskController::class, 'hierarchy']);
        Route::post('/tasks', [TaskController::class, 'store']);
        Route::get('/tasks/{id}', [TaskController::class, 'show']);
        Route::patch('/tasks/{id}/status', [TaskController::class, 'updateStatus']);
        Route::patch('/tasks/{id}/assign', [TaskController::class, 'assign']);

        // Task Dependencies (HARD_BLOCK / WARNING)
        Route::get('/tasks/{taskId}/dependencies', [TaskDependencyController::class, 'index']);
        Route::post('/tasks/{taskId}/dependencies', [TaskDependencyController::class, 'store']);
        Route::delete('/tasks/{taskId}/dependencies/{dependencyId}', [TaskDependencyController::class, 'destroy']);

        // FTR-K04-03: Dual-Approval Task Release Gate
        Route::get('/tasks/{taskId}/approvals', [ApprovalController::class, 'index']);
        Route::post('/tasks/{taskId}/approvals', [ApprovalController::class, 'store']);

        // FTR-K04-05: Code Review, QA Testing, & Rework Loop
        Route::post('/tasks/{taskId}/reviews', [ReviewController::class, 'submitReview']);

        // FTR-K04-06: Verification & Completion Sign-off
        Route::patch('/tasks/{taskId}/pm-verify', [ReviewController::class, 'pmVerify']);
        Route::patch('/tasks/{taskId}/tl-signoff', [ReviewController::class, 'tlSignoff']);
        Route::patch('/tasks/{taskId}/sign-off-done', [ReviewController::class, 'tlSignoff']);

        // Weekly Rollover & Active Task Change Log (MoM D-3 Audit Trail)
        Route::post('/projects/{projectId}/weekly-rollover', [WeeklyCycleController::class, 'rollover']);
        Route::patch('/tasks/{taskId}/active-change', [WeeklyCycleController::class, 'activeChange']);
        Route::get('/tasks/{taskId}/change-logs', [WeeklyCycleController::class, 'changeLogs']);

        // FTR-K04-07, API-K04-01 & API-K04-02: Deliverable Progress & Project Tasks (E-5, D-3, D-4)
        Route::get('/projects/{projectId}/deliverable-progress', [ProgressController::class, 'getDeliverableProgress']);
        Route::get('/projects/{projectId}/tasks', [TaskController::class, 'projectTasks']);
        Route::get('/modules/{moduleId}/progress', [ProgressController::class, 'getModuleProgress']);

        // Integrasi Eksternal: Modul F-2 (SDM), Modul E-3, & Modul D-1
        Route::get('/employees', [ExternalProjectController::class, 'employees']);
        Route::get('/projects', [ExternalProjectController::class, 'projectsIndex']);
        Route::get('/projects/{projectId}/execution-readiness', [ExternalProjectController::class, 'executionReadiness']);
        Route::get('/projects/{projectId}/planning-references', [ExternalProjectController::class, 'planningReferences']);
        Route::get('/projects/{projectId}', [ExternalProjectController::class, 'projectIntake']);
        Route::get('/projects/{projectId}/guard', [ExternalProjectController::class, 'projectGuard']);
    });
});
