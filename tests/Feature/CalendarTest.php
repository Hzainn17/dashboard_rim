<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\CalendarEvent;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_view_calendar_with_manual_events_and_auto_integrations(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $architect = User::factory()->create();
        Employee::factory()->for($architect)->create();

        $currentMonth = (int) now()->month;
        $currentYear = (int) now()->year;

        // 1. Manual Event
        $manualEvent = CalendarEvent::factory()->create([
            'title' => 'Rapat Koordinasi MEP',
            'type' => 'meeting',
            'start_at' => Carbon::create($currentYear, $currentMonth, 15, 10, 0),
            'end_at' => Carbon::create($currentYear, $currentMonth, 15, 12, 0),
            'created_by' => $admin->id,
        ]);

        // 2. Project with due date in current month (Automatic Deadline Event)
        $project = Project::factory()->create([
            'name' => 'Villa Canggu',
            'due_date' => Carbon::create($currentYear, $currentMonth, 20),
            'owner_id' => $admin->id,
        ]);

        // 3. Attendance Site Visit in current month (Automatic Site Visit Event)
        Attendance::factory()->create([
            'user_id' => $architect->id,
            'mode' => 'site_visit',
            'site_visit_project_id' => $project->id,
            'date' => Carbon::create($currentYear, $currentMonth, 10),
            'check_in_at' => Carbon::create($currentYear, $currentMonth, 10, 9, 30),
            'notes' => 'Inspeksi pengecoran balok lantai 2',
        ]);

        $response = $this->actingAs($admin)->get("/calendar?month={$currentMonth}&year={$currentYear}");

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Calendar/Index')
            ->where('events', fn ($events) => collect($events)
                ->where('type', '!=', 'holiday')
                ->count() === 3)
            ->has('projects')
            ->has('teamMembers')
            ->where('currentMonth', $currentMonth)
            ->where('currentYear', $currentYear)
        );
    }

    public function test_user_can_create_new_calendar_event(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $coworker = User::factory()->create();
        Employee::factory()->for($coworker)->create();

        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $response = $this->actingAs($admin)->post('/calendar/events', [
            'title' => 'Asistensi Denah bersama Ibu Maya',
            'type' => 'milestone',
            'project_id' => $project->id,
            'start_date' => now()->format('Y-m-d'),
            'start_time' => '14:00',
            'end_date' => now()->format('Y-m-d'),
            'end_time' => '15:30',
            'location' => 'Meeting Room 1 / Google Meet',
            'description' => 'Membahas revisi denah zoning kamar utama.',
            'participant_ids' => [$coworker->id],
        ]);

        $this->assertDatabaseHas('calendar_events', [
            'title' => 'Asistensi Denah bersama Ibu Maya',
            'type' => 'milestone',
            'project_id' => $project->id,
            'location' => 'Meeting Room 1 / Google Meet',
            'created_by' => $admin->id,
        ]);

        $event = CalendarEvent::where('title', 'Asistensi Denah bersama Ibu Maya')->first();
        $this->assertNotNull($event);
        $this->assertTrue($event->participants->contains($coworker->id));

        $response->assertRedirect();
    }

    public function test_user_can_delete_manual_calendar_event(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $event = CalendarEvent::factory()->create([
            'title' => 'Event yang akan dibatalkan',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->delete("/calendar/events/{$event->id}");

        $response->assertRedirect();
        $this->assertDatabaseMissing('calendar_events', ['id' => $event->id]);
    }

    public function test_calendar_automatically_includes_indonesian_national_holidays_and_cuti_bersama(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $this->actingAs($admin)
            ->get(route('calendar.index', ['month' => 12, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Calendar/Index')
                ->where('events', fn ($events) => collect($events)
                    ->contains(fn ($ev) => $ev['date'] === '2026-12-25'
                        && $ev['type'] === 'holiday'
                        && $ev['title'] === 'Hari Raya Natal')
                    && collect($events)
                        ->contains(fn ($ev) => $ev['date'] === '2026-12-24'
                            && $ev['type'] === 'holiday'
                            && str_contains($ev['title'], 'Cuti Bersama')))
            );
    }

    public function test_only_admins_can_create_or_delete_studio_holiday_events(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        $this->actingAs($employee)
            ->post(route('calendar.events.store'), [
                'title' => 'Libur Sepihak',
                'type' => 'holiday',
                'start_date' => '2026-12-28',
                'end_date' => '2026-12-28',
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->post(route('calendar.events.store'), [
                'title' => 'Libur Studio Resmi',
                'type' => 'holiday',
                'start_date' => '2026-12-28',
                'end_date' => '2026-12-29',
            ])
            ->assertRedirect();

        $holidayEvent = CalendarEvent::query()->where('title', 'Libur Studio Resmi')->firstOrFail();

        $this->actingAs($employee)
            ->delete(route('calendar.events.destroy', $holidayEvent))
            ->assertForbidden();

        $this->actingAs($admin)
            ->get(route('calendar.index', ['month' => 12, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('events', fn ($events) => collect($events)
                    ->where('raw_id', $holidayEvent->id)
                    ->pluck('date')
                    ->values()
                    ->all() === ['2026-12-28', '2026-12-29'])
            );
    }
}
