<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class MetricsEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_metrics_endpoint_returns_prometheus_exposition_format(): void
    {
        $admin = User::factory()->superAdmin()->create();
        Project::factory()->create([
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'owner_id' => $admin->id,
        ]);

        Config::set('services.metrics.token', null);

        $response = $this->get(route('metrics'));

        $response->assertOk();
        $this->assertStringContainsString('text/plain', (string) $response->headers->get('content-type'));

        $content = (string) $response->getContent();
        $this->assertStringContainsString('rim_app_up 1', $content);
        $this->assertStringContainsString('rim_database_up 1', $content);
        $this->assertStringContainsString('rim_users_total 1', $content);
        $this->assertStringContainsString('rim_projects_total{type="pembangunan",status="ongoing"} 1', $content);
        $this->assertStringContainsString('rim_construction_debts_unpaid_amount', $content);
    }

    public function test_metrics_endpoint_requires_valid_token_when_configured(): void
    {
        Config::set('services.metrics.token', 'secret-metrics-token');

        $this->get(route('metrics'))->assertForbidden();

        $this->withHeaders(['Authorization' => 'Bearer wrong-token'])
            ->get(route('metrics'))
            ->assertForbidden();

        $this->withHeaders(['Authorization' => 'Bearer secret-metrics-token'])
            ->get(route('metrics'))
            ->assertOk();

        $this->get(route('metrics', ['token' => 'secret-metrics-token']))
            ->assertOk();
    }
}
