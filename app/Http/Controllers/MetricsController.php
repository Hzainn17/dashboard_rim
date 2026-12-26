<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\ConstructionAccount;
use App\Models\ConstructionDebt;
use App\Models\ConstructionPurchase;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class MetricsController extends Controller
{
    /**
     * Expose application & operational metrics in Prometheus text exposition format.
     */
    public function __invoke(Request $request): Response
    {
        $configuredToken = config('services.metrics.token');

        if (is_string($configuredToken) && $configuredToken !== '') {
            $providedToken = (string) ($request->bearerToken() ?: $request->header('X-Metrics-Token') ?: $request->query('token', ''));
            abort_unless($providedToken !== '' && hash_equals($configuredToken, $providedToken), 403);
        } elseif (! app()->environment(['local', 'testing'])) {
            abort(403, 'METRICS_TOKEN must be configured outside local/testing environments.');
        }

        $lines = [];

        $lines[] = '# HELP rim_app_up Whether the Dashboard-RIM application is responding.';
        $lines[] = '# TYPE rim_app_up gauge';
        $lines[] = 'rim_app_up 1';

        $lines[] = '# HELP rim_php_memory_usage_bytes Current PHP memory usage in bytes.';
        $lines[] = '# TYPE rim_php_memory_usage_bytes gauge';
        $lines[] = 'rim_php_memory_usage_bytes '.memory_get_usage(true);

        $lines[] = '# HELP rim_php_memory_peak_bytes Peak PHP memory usage in bytes.';
        $lines[] = '# TYPE rim_php_memory_peak_bytes gauge';
        $lines[] = 'rim_php_memory_peak_bytes '.memory_get_peak_usage(true);

        $dbUp = 0;
        $dbPingSeconds = 0.0;

        try {
            $start = microtime(true);
            DB::select('SELECT 1');
            $dbPingSeconds = microtime(true) - $start;
            $dbUp = 1;
        } catch (\Throwable) {
            $dbUp = 0;
        }

        $lines[] = '# HELP rim_database_up Whether the database connection is healthy.';
        $lines[] = '# TYPE rim_database_up gauge';
        $lines[] = "rim_database_up {$dbUp}";

        $lines[] = '# HELP rim_database_ping_seconds Database SELECT 1 latency in seconds.';
        $lines[] = '# TYPE rim_database_ping_seconds gauge';
        $lines[] = 'rim_database_ping_seconds '.number_format($dbPingSeconds, 6, '.', '');

        if ($dbUp === 1) {
            $lines[] = '# HELP rim_users_total Total registered users.';
            $lines[] = '# TYPE rim_users_total gauge';
            $lines[] = 'rim_users_total '.User::query()->count();

            $projectGroups = Project::query()
                ->selectRaw('project_type, status, COUNT(*) as total')
                ->groupBy('project_type', 'status')
                ->get();

            $lines[] = '# HELP rim_projects_total Total projects grouped by type and status.';
            $lines[] = '# TYPE rim_projects_total gauge';
            foreach ($projectGroups as $group) {
                $type = $this->escapeLabel((string) ($group->project_type ?: 'unknown'));
                $status = $this->escapeLabel((string) ($group->status ?: 'unknown'));
                $lines[] = "rim_projects_total{type=\"{$type}\",status=\"{$status}\"} ".(int) $group->total;
            }

            $lines[] = '# HELP rim_attendance_today_total Total attendance records for today.';
            $lines[] = '# TYPE rim_attendance_today_total gauge';
            $lines[] = 'rim_attendance_today_total '.Attendance::query()->whereDate('date', today()->format('Y-m-d'))->count();

            $lines[] = '# HELP rim_construction_accounts_total Total construction bank and petty cash accounts.';
            $lines[] = '# TYPE rim_construction_accounts_total gauge';
            $lines[] = 'rim_construction_accounts_total '.ConstructionAccount::query()->count();

            $lines[] = '# HELP rim_construction_purchases_total Total construction purchase receipts.';
            $lines[] = '# TYPE rim_construction_purchases_total gauge';
            $lines[] = 'rim_construction_purchases_total '.ConstructionPurchase::query()->count();

            $unpaidPayables = (int) ConstructionDebt::query()
                ->where('direction', 'payable')
                ->get()
                ->sum(fn (ConstructionDebt $debt): int => $debt->remainingAmount());

            $lines[] = '# HELP rim_construction_debts_unpaid_amount Total unpaid construction payable debt in IDR.';
            $lines[] = '# TYPE rim_construction_debts_unpaid_amount gauge';
            $lines[] = "rim_construction_debts_unpaid_amount {$unpaidPayables}";
        }

        $body = implode("\n", $lines)."\n";

        return response($body, 200, [
            'Content-Type' => 'text/plain; version=0.0.4; charset=utf-8',
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
        ]);
    }

    private function escapeLabel(string $value): string
    {
        return str_replace(['\\', '"', "\n"], ['\\\\', '\\"', '\\n'], $value);
    }
}
