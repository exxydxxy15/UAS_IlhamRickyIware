<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCoopSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->session()->has('coop_user_id')) {
            return response()->json(['message' => 'Login diperlukan.'], 401);
        }

        return $next($request);
    }
}
