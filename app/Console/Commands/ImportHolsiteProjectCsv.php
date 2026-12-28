<?php

namespace App\Console\Commands;

use App\Models\Project;
use App\Services\HolsiteCsvImportService;
use Illuminate\Console\Command;

class ImportHolsiteProjectCsv extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'construction:import-holsite
                            {project_id : ID proyek RIM Konstruksi tujuan}
                            {--pembayaran= : Path file pembayaran-proyek.csv}
                            {--pembelian= : Path file pembelian-proyek.csv}
                            {--absensi= : Path file absensi-proyek.csv}
                            {--payroll= : Path file payroll-proyek.csv}
                            {--subkontraktor= : Path file subkontraktor-proyek.csv}
                            {--material= : Path file material-proyek.csv}
                            {--budget= : Nilai kontrak baru proyek (opsional)}
                            {--retention= : Persentase retensi proyek (opsional)}
                            {--account= : ID rekening default (opsional)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Impor file CSV ekspor Holsite ke dalam proyek RIM Konstruksi secara idempoten';

    /**
     * Execute the console command.
     */
    public function handle(HolsiteCsvImportService $importer): int
    {
        $project = Project::query()->find((int) $this->argument('project_id'));
        if (! $project) {
            $this->error('Proyek tidak ditemukan.');

            return self::FAILURE;
        }

        $files = array_filter([
            'pembayaran' => $this->option('pembayaran') ?: null,
            'pembelian' => $this->option('pembelian') ?: null,
            'absensi' => $this->option('absensi') ?: null,
            'payroll' => $this->option('payroll') ?: null,
            'subkontraktor' => $this->option('subkontraktor') ?: null,
            'material' => $this->option('material') ?: null,
        ]);

        if ($files === [] && ! $this->option('budget')) {
            $this->warn('Tidak ada file CSV atau opsi --budget yang diberikan.');

            return self::FAILURE;
        }

        $options = [
            'default_account_id' => $this->option('account') ? (int) $this->option('account') : null,
            'estimated_budget' => $this->option('budget') ? (int) $this->option('budget') : null,
            'retention_percent' => $this->option('retention') !== null ? (float) $this->option('retention') : null,
        ];

        $summary = $importer->importForProject($project, $files, $options);

        $this->info("Migrasi Holsite selesai untuk: {$summary['project_name']} (#{$summary['project_id']})");
        $this->table(
            ['Metrik', 'Jumlah'],
            [
                ['Rekening dibuat', $summary['accounts_created']],
                ['Supplier baru', $summary['suppliers_created']],
                ['Pekerja baru', $summary['workers_created']],
                ['Material katalog', $summary['materials_upserted']],
                ['Termin disinkronkan', $summary['terms_synced']],
                ['Pembayaran klien diimpor', $summary['payments_imported']],
                ['Pembayaran klien dilewati', $summary['payments_skipped']],
                ['Pembelian diimpor', $summary['purchases_imported']],
                ['Pembelian dilewati', $summary['purchases_skipped']],
                ['Baris absensi disimpan', $summary['attendances_saved']],
                ['Batch payroll diimpor', $summary['payrolls_imported']],
                ['Batch payroll dilewati', $summary['payrolls_skipped']],
                ['Subkon (SPK) diimpor', $summary['subcontracts_imported']],
                ['Subkon (SPK) dilewati', $summary['subcontracts_skipped']],
            ]
        );

        return self::SUCCESS;
    }
}
