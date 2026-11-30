<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_breeze_profile_routes_are_disabled(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/profile')->assertNotFound();
        $this->actingAs($user)->patch('/profile', ['name' => 'Test User'])->assertNotFound();
        $this->actingAs($user)->delete('/profile', ['password' => 'password'])->assertNotFound();
        $this->assertNotNull($user->fresh());
    }
}
