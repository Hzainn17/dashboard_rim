<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * Mark studio or construction notifications as read independently for the authenticated user.
     */
    public function markRead(Request $request): RedirectResponse
    {
        $scope = (string) $request->input('scope', 'studio');

        if ($scope === 'construction') {
            $request->user()->update([
                'construction_notifications_read_at' => now(),
            ]);
        } else {
            $request->user()->update([
                'notifications_read_at' => now(),
            ]);
        }

        return redirect()->back();
    }
}
