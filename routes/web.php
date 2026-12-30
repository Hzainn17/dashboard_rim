<?php

use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\ConstructionController;
use App\Http\Controllers\ConstructionGlobalController;
use App\Http\Controllers\ConstructionProjectController;
use App\Http\Controllers\ConstructionProjectPhase2Controller;
use App\Http\Controllers\ConstructionProjectPhase3Controller;
use App\Http\Controllers\DailyTaskController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\FieldProjectController;
use App\Http\Controllers\MetricsController;
use App\Http\Controllers\MyProfileController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PayrollController;
use App\Http\Controllers\PlanningDocumentController;
use App\Http\Controllers\ProjectClientBriefController;
use App\Http\Controllers\ProjectClientEvaluationController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ProspectSurveyController;
use App\Http\Controllers\StudioSettingController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return redirect()->route('login');
});

// Prometheus metrics scrape endpoint for Grafana monitoring
Route::get('/metrics', MetricsController::class)->name('metrics');

// Public client brief form (shared to client via WhatsApp link)
Route::get('/brief/{token}', [ProjectClientBriefController::class, 'show'])
    ->middleware('throttle:brief-view')
    ->name('brief.show');
Route::post('/brief/{token}', [ProjectClientBriefController::class, 'submit'])
    ->middleware('throttle:10,1')
    ->name('brief.submit');
Route::get('/brief/{token}/files/{filename}', [ProjectClientBriefController::class, 'servePublicFile'])
    ->middleware('throttle:brief-file')
    ->name('brief.file');

// Public client satisfaction / evaluation form (shared via WhatsApp after planning completion)
Route::get('/feedback/{token}', [ProjectClientEvaluationController::class, 'show'])
    ->middleware('throttle:brief-view')
    ->name('feedback.show');
Route::post('/feedback/{token}', [ProjectClientEvaluationController::class, 'submit'])
    ->middleware('throttle:10,1')
    ->name('feedback.submit');

// Public pre-deal prospect survey form (shared via WhatsApp before project creation)
Route::get('/survey-prospek/{token}', [ProspectSurveyController::class, 'showPublic'])
    ->middleware('throttle:brief-view')
    ->name('prospect-surveys.public.show');
Route::post('/survey-prospek/{token}', [ProspectSurveyController::class, 'submitPublic'])
    ->middleware('throttle:10,1')
    ->name('prospect-surveys.public.submit');
Route::get('/survey-prospek/{token}/files/{filename}', [ProspectSurveyController::class, 'servePublicFile'])
    ->middleware('throttle:brief-file')
    ->name('prospect-surveys.public.file');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/konstruksi', [ConstructionController::class, 'index'])->name('construction.index');
    Route::prefix('konstruksi')->name('construction.')->group(function () {
        Route::get('/proyek', [ConstructionController::class, 'projects'])->name('projects.index');
        Route::post('/proyek', [ConstructionController::class, 'storeProject'])->name('projects.store');
        Route::put('/proyek/{project}', [ConstructionController::class, 'updateProject'])->name('projects.update');
        Route::patch('/proyek/{project}/status', [ConstructionController::class, 'updateProjectStatus'])->name('projects.status');
        Route::delete('/proyek/{project}', [ConstructionController::class, 'destroyProject'])->name('projects.destroy');
        Route::get('/proyek/{project}', [ConstructionProjectController::class, 'show'])->name('projects.show');
        Route::put('/proyek/{project}/settings', [ConstructionProjectController::class, 'updateSettings'])->name('projects.settings');
        Route::put('/proyek/{project}/terms', [ConstructionProjectController::class, 'syncTerms'])->name('projects.terms.sync');
        Route::delete('/proyek/{project}/terms/{term}', [ConstructionProjectController::class, 'destroyTerm'])->name('projects.terms.destroy');
        Route::get('/proyek/{project}/terms/{term}/invoice', [ConstructionProjectController::class, 'pdfClientTermInvoice'])->name('projects.terms.invoice');
        Route::post('/proyek/{project}/payments', [ConstructionProjectController::class, 'storeClientPayment'])->name('projects.payments.store');
        Route::put('/proyek/{project}/payments/{payment}', [ConstructionProjectController::class, 'updateClientPayment'])->name('projects.payments.update');
        Route::delete('/proyek/{project}/payments/{payment}', [ConstructionProjectController::class, 'destroyClientPayment'])->name('projects.payments.destroy');
        Route::get('/proyek/{project}/payments/{payment}/receipt', [ConstructionProjectController::class, 'pdfClientPaymentReceipt'])->name('projects.payments.receipt');

        // Phase 2: Project Team, Attendance, Kasbon, Wage Payroll & Daily Reports (LHP)
        Route::post('/proyek/{project}/team', [ConstructionProjectPhase2Controller::class, 'storeTeamMember'])->name('projects.team.store');
        Route::post('/proyek/{project}/team/bulk-destroy', [ConstructionProjectPhase2Controller::class, 'bulkDestroyTeamMembers'])->name('projects.team.bulk-destroy');
        Route::put('/proyek/{project}/team/{assignment}', [ConstructionProjectPhase2Controller::class, 'updateTeamMember'])->name('projects.team.update');
        Route::delete('/proyek/{project}/team/{assignment}', [ConstructionProjectPhase2Controller::class, 'destroyTeamMember'])->name('projects.team.destroy');
        Route::post('/proyek/{project}/attendance', [ConstructionProjectPhase2Controller::class, 'saveAttendance'])->name('projects.attendance.save');
        Route::get('/proyek/{project}/attendance/export', [ConstructionProjectPhase2Controller::class, 'exportAttendanceCsv'])->name('projects.attendance.export');
        Route::get('/proyek/{project}/attendance/export-pdf', [ConstructionProjectPhase2Controller::class, 'exportAttendancePdf'])->name('projects.attendance.export-pdf');
        Route::post('/proyek/{project}/advances', [ConstructionProjectPhase2Controller::class, 'storeAdvance'])->name('projects.advances.store');
        Route::delete('/proyek/{project}/advances/{advance}', [ConstructionProjectPhase2Controller::class, 'destroyAdvance'])->name('projects.advances.destroy');
        Route::post('/proyek/{project}/payrolls', [ConstructionProjectPhase2Controller::class, 'storePayroll'])->name('projects.payrolls.store');
        Route::put('/proyek/{project}/payrolls/{payroll}/items/{item}', [ConstructionProjectPhase2Controller::class, 'updatePayrollItem'])->name('projects.payrolls.items.update');
        Route::delete('/proyek/{project}/payrolls/{payroll}', [ConstructionProjectPhase2Controller::class, 'destroyPayroll'])->name('projects.payrolls.destroy');
        Route::get('/proyek/{project}/payrolls/{payroll}/pdf', [ConstructionProjectPhase2Controller::class, 'pdfPayroll'])->name('projects.payrolls.pdf');
        Route::post('/proyek/{project}/daily-reports', [ConstructionProjectPhase2Controller::class, 'storeDailyReport'])->name('projects.daily-reports.store');
        Route::post('/proyek/{project}/daily-reports/import-pdf', [ConstructionProjectPhase2Controller::class, 'importDailyReportsPdf'])->name('projects.daily-reports.import-pdf');
        Route::patch('/proyek/{project}/daily-reports/{report}/status', [ConstructionProjectPhase2Controller::class, 'updateDailyReportStatus'])->name('projects.daily-reports.status');
        Route::delete('/proyek/{project}/daily-reports/{report}', [ConstructionProjectPhase2Controller::class, 'destroyDailyReport'])->name('projects.daily-reports.destroy');
        Route::get('/proyek/{project}/daily-reports/{report}/pdf', [ConstructionProjectPhase2Controller::class, 'pdfDailyReport'])->name('projects.daily-reports.pdf');

        // Phase 3: Subcontracts (SPK), Equipment Rentals & Project Reports Export
        Route::post('/proyek/{project}/subcontracts', [ConstructionProjectPhase3Controller::class, 'storeSubcontract'])->name('projects.subcontracts.store');
        Route::put('/proyek/{project}/subcontracts/{subcontract}', [ConstructionProjectPhase3Controller::class, 'updateSubcontract'])->name('projects.subcontracts.update');
        Route::patch('/proyek/{project}/subcontracts/{subcontract}/complete', [ConstructionProjectPhase3Controller::class, 'completeSubcontract'])->name('projects.subcontracts.complete');
        Route::delete('/proyek/{project}/subcontracts/{subcontract}', [ConstructionProjectPhase3Controller::class, 'destroySubcontract'])->name('projects.subcontracts.destroy');
        Route::put('/proyek/{project}/subcontracts/{subcontract}/terms', [ConstructionProjectPhase3Controller::class, 'syncSubcontractTerms'])->name('projects.subcontracts.terms.sync');
        Route::post('/proyek/{project}/subcontracts/{subcontract}/attachments', [ConstructionProjectPhase3Controller::class, 'storeSubcontractAttachments'])->name('projects.subcontracts.attachments.store');
        Route::delete('/proyek/{project}/subcontracts/{subcontract}/attachments/{index}', [ConstructionProjectPhase3Controller::class, 'destroySubcontractAttachment'])->name('projects.subcontracts.attachments.destroy');
        Route::post('/proyek/{project}/subcontracts/{subcontract}/progress', [ConstructionProjectPhase3Controller::class, 'storeSubcontractProgress'])->name('projects.subcontracts.progress.store');
        Route::post('/proyek/{project}/subcontracts/{subcontract}/payments', [ConstructionProjectPhase3Controller::class, 'storeSubcontractPayment'])->name('projects.subcontracts.payments.store');
        Route::delete('/proyek/{project}/subcontracts/{subcontract}/payments/{payment}', [ConstructionProjectPhase3Controller::class, 'destroySubcontractPayment'])->name('projects.subcontracts.payments.destroy');

        Route::post('/proyek/{project}/equipment', [ConstructionProjectPhase3Controller::class, 'storeEquipmentRental'])->name('projects.equipment.store');
        Route::patch('/proyek/{project}/equipment/{rental}/return', [ConstructionProjectPhase3Controller::class, 'returnEquipmentRental'])->name('projects.equipment.return');
        Route::delete('/proyek/{project}/equipment/{rental}', [ConstructionProjectPhase3Controller::class, 'destroyEquipmentRental'])->name('projects.equipment.destroy');

        Route::get('/proyek/{project}/reports/pdf', [ConstructionProjectPhase3Controller::class, 'exportReportPdf'])->name('projects.reports.pdf');
        Route::get('/proyek/{project}/reports/csv', [ConstructionProjectPhase3Controller::class, 'exportReportCsv'])->name('projects.reports.csv');

        Route::post('/proyek/{project}/materials/import', [ConstructionProjectPhase3Controller::class, 'importProjectMaterials'])->name('projects.materials.import');
        Route::post('/proyek/{project}/materials/opname', [ConstructionProjectPhase3Controller::class, 'storeMaterialOpname'])->name('projects.materials.opname.store');
        Route::post('/proyek/{project}/materials/transfer', [ConstructionProjectPhase3Controller::class, 'storeMaterialTransfer'])->name('projects.materials.transfer.store');
        Route::delete('/proyek/{project}/materials/opname/{movement}', [ConstructionProjectPhase3Controller::class, 'destroyMaterialMovement'])->name('projects.materials.movements.destroy');
        Route::patch('/proyek/{project}/materials/update-category', [ConstructionProjectPhase3Controller::class, 'updateProjectMaterialCategory'])->name('projects.materials.update-category');
        Route::put('/proyek/{project}/materials/{materialImport}', [ConstructionProjectPhase3Controller::class, 'updateProjectMaterialImport'])->name('projects.materials.update');
        Route::get('/proyek/{project}/materials/export-pdf', [ConstructionProjectPhase3Controller::class, 'exportMaterialsPdf'])->name('projects.materials.pdf');
        Route::get('/proyek/{project}/materials/export-csv', [ConstructionProjectPhase3Controller::class, 'exportMaterialsCsv'])->name('projects.materials.csv');

        Route::get('/pembelian', [ConstructionController::class, 'purchases'])->name('purchases.index');
        Route::post('/pembelian', [ConstructionController::class, 'storePurchase'])->name('purchases.store');
        Route::put('/pembelian/{purchase}', [ConstructionController::class, 'updatePurchase'])->name('purchases.update');
        Route::post('/pembelian/bulk', [ConstructionController::class, 'storeBulkPurchases'])->name('purchases.bulk');
        Route::delete('/pembelian/{purchase}', [ConstructionController::class, 'destroyPurchase'])->name('purchases.destroy');

        Route::get('/keuangan', [ConstructionController::class, 'finance'])->name('finance.index');
        Route::post('/keuangan/transaksi', [ConstructionController::class, 'storeTransaction'])->name('transactions.store');
        Route::delete('/keuangan/transaksi/{transaction}', [ConstructionController::class, 'destroyTransaction'])->name('transactions.destroy');

        Route::get('/hutang', [ConstructionController::class, 'debts'])->name('debts.index');
        Route::post('/hutang', [ConstructionController::class, 'storeDebt'])->name('debts.store');
        Route::post('/hutang/{debt}/bayar', [ConstructionController::class, 'storeDebtPayment'])->name('debts.pay');
        Route::delete('/hutang/{debt}/bayar/{payment}', [ConstructionController::class, 'destroyDebtPayment'])->name('debts.payments.destroy');
        Route::delete('/hutang/{debt}', [ConstructionController::class, 'destroyDebt'])->name('debts.destroy');

        Route::get('/master-data', [ConstructionController::class, 'masterData'])->name('master-data.index');
        Route::get('/brand-asset/{filename}', [ConstructionGlobalController::class, 'brandAsset'])->name('brand-asset');
        Route::get('/kantor', [ConstructionGlobalController::class, 'office'])->name('office.index');
        Route::get('/kantor/pembayaran-klien', [ConstructionGlobalController::class, 'officeClientPayments'])->name('office.client-payments');
        Route::get('/kantor/inventaris-alat', [ConstructionGlobalController::class, 'officeEquipment'])->name('office.equipment');
        Route::get('/kantor/stok-material', [ConstructionGlobalController::class, 'officeMaterials'])->name('office.materials');
        Route::post('/kantor/stok-material/opname', [ConstructionGlobalController::class, 'storeMaterialOpname'])->name('office.materials.opname.store');
        Route::post('/kantor/stok-material/transfer', [ConstructionGlobalController::class, 'storeMaterialTransfer'])->name('office.materials.transfer.store');
        Route::delete('/kantor/stok-material/mutasi/{movement}', [ConstructionGlobalController::class, 'destroyMaterialMovement'])->name('office.materials.movements.destroy');
        Route::get('/kantor/lhp', [ConstructionGlobalController::class, 'officeDailyReports'])->name('office.daily-reports');
        Route::get('/kantor/lhp/export-pdf', [ConstructionGlobalController::class, 'pdfPeriodicDailyReports'])->name('office.daily-reports.export-pdf');
        Route::get('/kantor/absensi', [ConstructionGlobalController::class, 'officeAttendance'])->name('office.attendance');
        Route::get('/kantor/karyawan-gaji', [ConstructionGlobalController::class, 'officeWorkforce'])->name('office.workforce');
        Route::get('/kantor/migrasi-data', [ConstructionGlobalController::class, 'officeMigration'])->name('office.migration');
        Route::post('/kantor/migrasi-data', [ConstructionGlobalController::class, 'storeOfficeMigration'])->name('office.migration.store');
        Route::get('/laporan', [ConstructionGlobalController::class, 'reports'])->name('reports.index');
        Route::get('/laporan/pdf', [ConstructionGlobalController::class, 'exportReportPdf'])->name('reports.pdf');
        Route::get('/laporan/csv', [ConstructionGlobalController::class, 'exportReportCsv'])->name('reports.csv');
        Route::post('/master-data/seed-defaults', [ConstructionController::class, 'seedDefaults'])->name('master-data.seed');
        Route::post('/master-data/accounts', [ConstructionController::class, 'storeAccount'])->name('accounts.store');
        Route::put('/master-data/accounts/{account}', [ConstructionController::class, 'updateAccount'])->name('accounts.update');
        Route::post('/master-data/accounts/{account}/merge', [ConstructionController::class, 'mergeAccount'])->name('accounts.merge');
        Route::delete('/master-data/accounts/{account}', [ConstructionController::class, 'destroyAccount'])->name('accounts.destroy');
        Route::post('/master-data/suppliers', [ConstructionController::class, 'storeSupplier'])->name('suppliers.store');
        Route::put('/master-data/suppliers/{supplier}', [ConstructionController::class, 'updateSupplier'])->name('suppliers.update');
        Route::delete('/master-data/suppliers/{supplier}', [ConstructionController::class, 'destroySupplier'])->name('suppliers.destroy');
        Route::post('/master-data/materials', [ConstructionController::class, 'storeMaterial'])->name('materials.store');
        Route::put('/master-data/materials/{material}', [ConstructionController::class, 'updateMaterial'])->name('materials.update');
        Route::delete('/master-data/materials/{material}', [ConstructionController::class, 'destroyMaterial'])->name('materials.destroy');
        Route::post('/master-data/workers', [ConstructionController::class, 'storeWorker'])->name('workers.store');
        Route::put('/master-data/workers/{worker}', [ConstructionController::class, 'updateWorker'])->name('workers.update');
        Route::delete('/master-data/workers/{worker}', [ConstructionController::class, 'destroyWorker'])->name('workers.destroy');
        Route::post('/master-data/equipments', [ConstructionController::class, 'storeEquipment'])->name('equipments.store');
        Route::put('/master-data/equipments/{equipment}', [ConstructionController::class, 'updateEquipment'])->name('equipments.update');
        Route::delete('/master-data/equipments/{equipment}', [ConstructionController::class, 'destroyEquipment'])->name('equipments.destroy');
    });
    Route::post('/notifications/mark-read', [NotificationController::class, 'markRead'])->name('notifications.mark-read');

    Route::get('/attendance', [AttendanceController::class, 'index'])->name('attendance.index');
    Route::get('/attendance/site-visit-photo/{filename}', [AttendanceController::class, 'showSiteVisitPhoto'])->name('attendance.site-visit-photo');
    Route::middleware('throttle:attendance-action')->group(function () {
        Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
        Route::post('/attendance/check-out', [AttendanceController::class, 'checkOut'])->name('attendance.check-out');
        Route::post('/attendance/overtime/start', [AttendanceController::class, 'startOvertime'])->name('attendance.overtime.start');
        Route::post('/attendance/overtime/{overtime}/stop', [AttendanceController::class, 'stopOvertime'])->name('attendance.overtime.stop');
        Route::post('/attendance/leave-requests', [AttendanceController::class, 'storeLeaveRequest'])->name('attendance.leave.store');
        Route::post('/attendance/adjustment', [AttendanceController::class, 'requestAdjustment'])->name('attendance.adjustment');
        Route::post('/attendance/confirm-checkout', [AttendanceController::class, 'confirmCheckout'])->name('attendance.confirm-checkout');
        Route::post('/attendance/checkout-and-overtime', [AttendanceController::class, 'checkoutAndOvertime'])->name('attendance.checkout-and-overtime');
    });

    // Project Management & Notion-style Kanban (Perencanaan) + Simple Field Projects (Lapangan)
    Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::get('/field-projects', [FieldProjectController::class, 'index'])->name('projects.field');
    Route::post('/field-projects', [FieldProjectController::class, 'store'])->name('projects.field.store');
    Route::get('/field-projects/{project}', [FieldProjectController::class, 'show'])->name('projects.field.show');
    Route::put('/field-projects/{project}', [FieldProjectController::class, 'update'])->name('projects.field.update');
    Route::delete('/field-projects/{project}', [FieldProjectController::class, 'destroy'])->name('projects.field.destroy');

    // Planning Commercial Documents (Surat Penawaran, Invoice, Kwitansi — Admin Perencanaan)
    Route::get('/planning-documents', [PlanningDocumentController::class, 'index'])->name('planning-documents.index');

    // Pre-Deal Prospect Surveys (Super Admin & Admin Project only)
    Route::get('/prospect-surveys', [ProspectSurveyController::class, 'index'])->name('prospect-surveys.index');
    Route::post('/prospect-surveys', [ProspectSurveyController::class, 'store'])->name('prospect-surveys.store');
    Route::get('/prospect-surveys/{survey}', [ProspectSurveyController::class, 'show'])->name('prospect-surveys.show');
    Route::put('/prospect-surveys/{survey}', [ProspectSurveyController::class, 'update'])->name('prospect-surveys.update');
    Route::post('/prospect-surveys/{survey}/send', [ProspectSurveyController::class, 'markSent'])->name('prospect-surveys.send');
    Route::post('/prospect-surveys/{survey}/unlock', [ProspectSurveyController::class, 'unlock'])->name('prospect-surveys.unlock');
    Route::post('/prospect-surveys/{survey}/regenerate', [ProspectSurveyController::class, 'regenerate'])->name('prospect-surveys.regenerate');
    Route::post('/prospect-surveys/{survey}/apply-template', [ProspectSurveyController::class, 'applyTemplate'])->name('prospect-surveys.apply-template');
    Route::post('/prospect-surveys/{survey}/responses', [ProspectSurveyController::class, 'updateResponses'])->name('prospect-surveys.responses');
    Route::get('/prospect-surveys/{survey}/print', [ProspectSurveyController::class, 'print'])->name('prospect-surveys.print');
    Route::post('/prospect-surveys/{survey}/convert-planning', [ProspectSurveyController::class, 'convertToPlanning'])->name('prospect-surveys.convert-planning');
    Route::post('/prospect-surveys/{survey}/convert-field', [ProspectSurveyController::class, 'convertToField'])->name('prospect-surveys.convert-field');
    Route::delete('/prospect-surveys/{survey}', [ProspectSurveyController::class, 'destroy'])->name('prospect-surveys.destroy');
    Route::post('/planning-documents', [PlanningDocumentController::class, 'store'])->name('planning-documents.store');
    Route::put('/planning-documents/{quote}', [PlanningDocumentController::class, 'update'])->name('planning-documents.update');
    Route::patch('/planning-documents/{quote}/payments', [PlanningDocumentController::class, 'updatePayments'])->name('planning-documents.payments');
    Route::patch('/planning-documents/{quote}/combined-payments', [PlanningDocumentController::class, 'updateCombinedPayments'])->name('planning-documents.combined-payments');
    Route::post('/planning-documents/{quote}/convert-project', [PlanningDocumentController::class, 'convertToProject'])->name('planning-documents.convert-project');
    Route::delete('/planning-documents/{quote}', [PlanningDocumentController::class, 'destroy'])->name('planning-documents.destroy');
    Route::get('/planning-documents/{quote}/pdf/quotation', [PlanningDocumentController::class, 'pdfQuotation'])->name('planning-documents.pdf.quotation');
    Route::get('/planning-documents/{quote}/pdf/combined', [PlanningDocumentController::class, 'pdfCombinedQuotation'])->name('planning-documents.pdf.combined');
    Route::get('/planning-documents/{quote}/pdf/combined-invoice', [PlanningDocumentController::class, 'pdfCombinedInvoice'])->name('planning-documents.pdf.combined-invoice');
    Route::get('/planning-documents/{quote}/pdf/combined-receipt', [PlanningDocumentController::class, 'pdfCombinedReceipt'])->name('planning-documents.pdf.combined-receipt');
    Route::get('/planning-documents/{quote}/pdf/invoice/{stage}', [PlanningDocumentController::class, 'pdfInvoice'])->name('planning-documents.pdf.invoice');
    Route::get('/planning-documents/{quote}/pdf/receipt/{stage}', [PlanningDocumentController::class, 'pdfReceipt'])->name('planning-documents.pdf.receipt');

    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('/projects/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::put('/projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::patch('/projects/{project}/status', [ProjectController::class, 'updateStatus'])->name('projects.status.update');
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');

    // Project Tasks, Stages & Updates
    Route::post('/projects/{project}/tasks', [ProjectController::class, 'storeTask'])->name('projects.tasks.store');
    Route::put('/projects/{project}/tasks/{task}', [ProjectController::class, 'updateTask'])->name('projects.tasks.update');
    Route::patch('/projects/{project}/tasks/{task}/status', [ProjectController::class, 'updateTaskStatus'])->name('projects.tasks.update-status');
    Route::delete('/projects/{project}/tasks/{task}', [ProjectController::class, 'destroyTask'])->name('projects.tasks.destroy');
    Route::post('/projects/{project}/updates', [ProjectController::class, 'storeUpdate'])->name('projects.updates.store');
    Route::post('/projects/{project}/stages', [ProjectController::class, 'storeStage'])->name('projects.stages.store');
    Route::patch('/projects/{project}/stages/reorder', [ProjectController::class, 'reorderStages'])->name('projects.stages.reorder');
    Route::put('/projects/{project}/stages/{stage}', [ProjectController::class, 'updateStage'])->name('projects.stages.update');
    Route::delete('/projects/{project}/stages/{stage}', [ProjectController::class, 'destroyStage'])->name('projects.stages.destroy');
    Route::get('/projects/{project}/timeline/print', [ProjectController::class, 'printTimeline'])->name('projects.timeline.print');

    // Client Brief (Data Eksisting Klien)
    Route::put('/projects/{project}/brief', [ProjectClientBriefController::class, 'updateFields'])->name('projects.brief.update');
    Route::post('/projects/{project}/brief/reference-image', [ProjectClientBriefController::class, 'uploadReferenceImage'])->name('projects.brief.reference-image');
    Route::post('/projects/{project}/brief/responses', [ProjectClientBriefController::class, 'updateResponses'])->name('projects.brief.responses');
    Route::post('/projects/{project}/brief/send', [ProjectClientBriefController::class, 'markSent'])->name('projects.brief.send');
    Route::post('/projects/{project}/brief/unlock', [ProjectClientBriefController::class, 'unlock'])->name('projects.brief.unlock');
    Route::post('/projects/{project}/brief/regenerate', [ProjectClientBriefController::class, 'regenerate'])->name('projects.brief.regenerate');
    Route::post('/projects/{project}/brief/apply-template', [ProjectClientBriefController::class, 'applyTemplate'])->name('projects.brief.apply-template');
    Route::get('/projects/{project}/brief/print', [ProjectClientBriefController::class, 'print'])->name('projects.brief.print');

    // Studio & Team Calendar
    Route::get('/calendar', [CalendarController::class, 'index'])->name('calendar.index');
    Route::post('/calendar/events', [CalendarController::class, 'store'])->name('calendar.events.store');
    Route::put('/calendar/events/{event}', [CalendarController::class, 'update'])->name('calendar.events.update');
    Route::patch('/calendar/events/{event}/toggle', [CalendarController::class, 'toggleFieldSchedule'])->name('calendar.events.toggle');
    Route::delete('/calendar/events/{event}', [CalendarController::class, 'destroy'])->name('calendar.events.destroy');

    // Daily To-Do & Team Work Tracker (Kerja Tim / Kerja Hari Ini)
    Route::get('/daily-tasks', [DailyTaskController::class, 'index'])->name('daily-tasks.index');
    Route::post('/daily-tasks', [DailyTaskController::class, 'store'])->name('daily-tasks.store');
    Route::post('/daily-tasks/carry-over', [DailyTaskController::class, 'carryOverBatch'])->name('daily-tasks.carry-over');
    Route::patch('/daily-tasks/{dailyTask}', [DailyTaskController::class, 'updateStatus'])->name('daily-tasks.update');
    Route::delete('/daily-tasks/{dailyTask}', [DailyTaskController::class, 'destroy'])->name('daily-tasks.destroy');

    // Personal Profile, KPI & Private Payslips
    Route::get('/my-profile', [MyProfileController::class, 'index'])->name('my-profile.index');
    Route::post('/my-profile/photo', [MyProfileController::class, 'updatePhoto'])->name('my-profile.photo.update');
    Route::delete('/my-profile/photo', [MyProfileController::class, 'deletePhoto'])->name('my-profile.photo.delete');
    Route::patch('/my-profile/contact', [MyProfileController::class, 'updateContact'])->name('my-profile.contact.update');
    Route::put('/my-profile/password', [MyProfileController::class, 'updatePassword'])->name('my-profile.password.update');

    // Employee Payslips & Printable Slip PDF
    Route::get('/my-slips', [PayrollController::class, 'mySlips'])->name('payroll.my-slips');
    Route::get('/payroll/items/{item}/slip', [PayrollController::class, 'printSlip'])->name('payroll.slip');

    Route::middleware('super_admin')->group(function () {
        Route::get('/employees', [EmployeeController::class, 'index'])->name('employees.index');
        Route::post('/employees', [EmployeeController::class, 'store'])->name('employees.store');
        Route::put('/employees/{employee}', [EmployeeController::class, 'update'])->name('employees.update');
        Route::post('/employees/{employee}/portrait', [EmployeeController::class, 'updatePortrait'])->name('employees.portrait.update');
        Route::delete('/employees/{employee}/portrait', [EmployeeController::class, 'deletePortrait'])->name('employees.portrait.delete');
        Route::patch('/employees/{employee}/toggle-status', [EmployeeController::class, 'toggleStatus'])->name('employees.toggle-status');
        Route::delete('/employees/{employee}', [EmployeeController::class, 'destroy'])->name('employees.destroy');

        Route::get('/attendance/approvals', [AttendanceController::class, 'approvals'])->name('attendance.approvals');
        Route::patch('/attendance/approvals/site-visit/{attendance}', [AttendanceController::class, 'approveSiteVisit'])->name('attendance.approvals.site-visit');
        Route::patch('/attendance/approvals/weekend-option/{attendance}', [AttendanceController::class, 'updateWeekendOption'])->name('attendance.approvals.weekend-option');
        Route::patch('/attendance/approvals/leave/{leaveRequest}', [AttendanceController::class, 'approveLeave'])->name('attendance.approvals.leave');
        Route::patch('/attendance/approvals/overtime/{overtime}', [AttendanceController::class, 'approveOvertime'])->name('attendance.approvals.overtime');
        Route::patch('/attendance/approvals/adjustment/{attendance}', [AttendanceController::class, 'approveAdjustment'])->name('attendance.approvals.adjustment');

        Route::get('/attendance/monitoring', [AttendanceController::class, 'monitoring'])->name('attendance.monitoring');
        Route::post('/attendance/monitoring/adjust', [AttendanceController::class, 'manualAdjust'])->name('attendance.monitoring.adjust');
        Route::post('/attendance/monitoring/holidays', [AttendanceController::class, 'storeHoliday'])->name('attendance.monitoring.holidays.store');
        Route::delete('/attendance/monitoring/holidays/{event}', [AttendanceController::class, 'destroyHoliday'])->name('attendance.monitoring.holidays.destroy');
        Route::get('/attendance/monitoring/export', [AttendanceController::class, 'exportCsv'])->name('attendance.monitoring.export');

        // Payroll Management
        Route::get('/payroll', [PayrollController::class, 'index'])->name('payroll.index');
        Route::post('/payroll/generate', [PayrollController::class, 'generate'])
            ->middleware('throttle:payroll-generate')
            ->name('payroll.generate');
        Route::put('/payroll/items/{item}', [PayrollController::class, 'updateItem'])->name('payroll.items.update');
        Route::patch('/payroll/{payroll}/finalize', [PayrollController::class, 'finalize'])->name('payroll.finalize');
        Route::patch('/payroll/{payroll}/mark-paid', [PayrollController::class, 'markPaid'])->name('payroll.mark-paid');
        Route::delete('/payroll/{payroll}', [PayrollController::class, 'destroy'])->name('payroll.destroy');
        Route::get('/payroll/{payroll}/export-bank', [PayrollController::class, 'exportBankCsv'])->name('payroll.export-bank');

        Route::get('/settings', [StudioSettingController::class, 'index'])->name('settings.index');

        // Client Satisfaction & Evaluation Recap (Super Admin / Owner only — Planning projects)
        Route::get('/evaluations', [ProjectClientEvaluationController::class, 'index'])->name('evaluations.index');
        Route::get('/evaluations/export', [ProjectClientEvaluationController::class, 'exportCsv'])->name('evaluations.export');
        Route::post('/projects/{project}/evaluation/send', [ProjectClientEvaluationController::class, 'ensureAndSend'])->name('projects.evaluation.send');
        Route::post('/projects/{project}/evaluation/regenerate', [ProjectClientEvaluationController::class, 'regenerate'])->name('projects.evaluation.regenerate');
        Route::put('/settings', [StudioSettingController::class, 'update'])->name('settings.update');
        Route::post('/settings/logo', [StudioSettingController::class, 'updateLogo'])->name('settings.logo.update');
        Route::delete('/settings/logo', [StudioSettingController::class, 'deleteLogo'])->name('settings.logo.delete');
        Route::post('/settings/portfolios', [StudioSettingController::class, 'storePortfolio'])->name('settings.portfolios.store');
        Route::post('/settings/portfolios/{portfolio}', [StudioSettingController::class, 'updatePortfolio'])->name('settings.portfolios.update');
        Route::delete('/settings/portfolios/{portfolio}', [StudioSettingController::class, 'destroyPortfolio'])->name('settings.portfolios.destroy');
    });
});

require __DIR__.'/auth.php';
