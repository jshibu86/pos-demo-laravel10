<?php

use App\Http\Controllers\PosController;
use Illuminate\Support\Facades\Route;

// Stateless on purpose: no session and no CSRF token, so a bill saved hours ago can still be sent.
Route::get('/products', [PosController::class, 'products']);
Route::post('/orders', [PosController::class, 'storeOrder'])->middleware('throttle:120,1');
