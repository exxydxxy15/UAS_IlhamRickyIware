<?php

use App\Http\Controllers\StoreController;
use Illuminate\Support\Facades\Route;

Route::get('/', [StoreController::class, 'home']);
Route::post('/login', [StoreController::class, 'login']);
Route::post('/logout', [StoreController::class, 'logout']);

Route::prefix('api')->group(function () {
    Route::post('/login', [StoreController::class, 'login']);
    Route::get('/session', [StoreController::class, 'session']);

    Route::middleware('coop.session')->group(function () {
        Route::post('/logout', [StoreController::class, 'logout']);
        Route::get('/dashboard', [StoreController::class, 'dashboard']);
        Route::get('/stock/low', [StoreController::class, 'lowStock']);
        Route::get('/products/{product}/history', [StoreController::class, 'productHistory']);
        Route::apiResource('products', StoreController::class)->only(['index', 'store', 'show', 'update']);
        Route::post('/products/{product}/restock', [StoreController::class, 'restock']);
        Route::get('/sales', [StoreController::class, 'sales']);
        Route::post('/sales', [StoreController::class, 'storeSale']);
        Route::get('/sales/{sale}', [StoreController::class, 'showSale']);
        Route::put('/sales/{sale}/cancel', [StoreController::class, 'cancelSale']);
        Route::post('/ai/suggest', [StoreController::class, 'suggest']);
    });
});
