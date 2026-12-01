<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\ComplexityWeight;
use App\Enums\TaskStatus;
use App\Enums\UserRole;
use App\Models\Module;
use App\Models\Task;
use App\Models\TaskApproval;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class F2EmployeeClientTest extends TestCase
{
    use RefreshDatabase;

    public function test_employees_endpoint_fetches_and_normalizes_f2_sdm_list(): void
    {
        Http::fake([
            '*/sdm*' => Http::response([
                'items' => [
                    [
                        'employeeId' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01',
                        'namaLengkap' => 'Haekal Khadafy',
                        'namaJabatan' => 'Backend Engineer',
                        'statusKerja' => 'karyawan',
                    ],
                    [
                        'employeeId' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a02',
                        'namaLengkap' => 'Rama Sadea Putra',
                        'namaJabatan' => 'Frontend Engineer',
                        'statusKerja' => 'karyawan',
                    ],
                ],
            ], 200),
        ]);

        $res = $this->withJwt('TL')->getJson('/api/v1/employees');
        $res->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.employeeId', '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01')
            ->assertJsonPath('data.0.name', 'Haekal Khadafy')
            ->assertJsonPath('data.0.position', 'Backend Engineer');
    }

    public function test_employees_endpoint_fails_closed_503_when_f2_is_unreachable(): void
    {
        Http::fake(function () {
            throw new ConnectionException('Connection refused');
        });

        $this->withJwt('TL')->getJson('/api/v1/employees')
            ->assertStatus(503)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('code', 'UPSTREAM_UNAVAILABLE');
    }

    public function test_assign_resolves_employee_name_from_f2_and_rejects_unknown_employee_id(): void
    {
        $module = Module::create([
            'project_id' => '01924b1e-7f32-7a81-9b12-45e8a1234567',
            'code' => 'MOD-F2-01',
            'name' => 'F2 Integration Module',
        ]);

        $task = Task::create([
            'module_id' => $module->id,
            'task_code' => 'TSK-F2-01',
            'title' => 'Task Assignee F-2',
            'complexity_weight' => ComplexityWeight::MEDIUM,
            'estimated_man_hours' => 4.0,
            'target_deadline' => now()->addDays(3),
            'status' => TaskStatus::TODO,
        ]);

        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::TECHNICAL_LEAD->value,
            'status' => ApprovalStatus::APPROVED,
        ]);
        TaskApproval::create([
            'task_id' => $task->id,
            'role' => UserRole::PROJECT_MANAGER->value,
            'status' => ApprovalStatus::APPROVED,
        ]);

        $validEmpId = '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01';
        Http::fake([
            '*/sdm*' => Http::response([
                'data' => [
                    [
                        'employeeId' => $validEmpId,
                        'name' => 'Haekal Khadafy',
                        'position' => 'Backend Engineer',
                        'status' => 'active',
                    ],
                ],
            ], 200),
        ]);

        // Valid employeeId without assignee_name resolves name from F-2
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/assign", [
            'assignee_id' => $validEmpId,
        ])->assertStatus(200)
            ->assertJsonPath('data.assignee_id', $validEmpId)
            ->assertJsonPath('data.assignee_name', 'Haekal Khadafy');

        // Unknown employeeId -> 422 INVALID_EMPLOYEE_ID
        $this->withJwt('PM')->patchJson("/api/v1/tasks/{$task->id}/assign", [
            'assignee_id' => '01929b4a-5f10-7a22-9d44-999999999999',
        ])->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_EMPLOYEE_ID');
    }
}
