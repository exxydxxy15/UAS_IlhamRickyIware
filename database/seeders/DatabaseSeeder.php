<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['username' => 'admin'],
            [
                'name' => 'Admin Koperasi',
                'email' => 'admin@sejahtera.test',
                'password' => Hash::make('password'),
            ]
        );
        User::updateOrCreate(
            ['username' => 'kasir'],
            [
                'name' => 'Petugas Kasir',
                'email' => 'kasir@sejahtera.test',
                'password' => Hash::make('password'),
            ]
        );

        if (Product::exists()) {
            return;
        }

        $products = collect([
            ['Pulpen Gel Hitam', 'Alat tulis', 5000, 0, 5],
            ['Buku Tulis 38 Lembar', 'Alat tulis', 4500, 30, 10],
            ['Kertas Folio Bergaris', 'Alat tulis', 12000, 3, 10],
            ['Pensil 2B', 'Alat tulis', 3000, 22, 8],
            ['Air Mineral 600 ml', 'Makanan', 4000, 12, 6],
            ['Roti Cokelat', 'Makanan', 8000, 5, 8],
            ['Mi Instan Goreng', 'Makanan', 3500, 20, 5],
            ['Sarung Tangan Praktikum', 'Perlengkapan praktikum', 15000, 18, 5],
            ['Masker Medis', 'Perlengkapan praktikum', 2000, 6, 10],
            ['Buku Catatan Laboratorium', 'Perlengkapan praktikum', 18000, 8, 4],
        ])->map(fn (array $data, int $index) => Product::create([
            'sku' => sprintf('BRG-%04d', $index + 1),
            'name' => $data[0],
            'category' => $data[1],
            'price' => $data[2],
            'stock' => $data[3],
            'minimum_stock' => $data[4],
        ]));

        foreach ($products as $product) {
            if ($product->stock > 0) {
                StockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $admin->id,
                    'movement_type' => 'stok_awal',
                    'quantity_delta' => $product->stock,
                    'stock_before' => 0,
                    'stock_after' => $product->stock,
                    'note' => 'Stok awal demo',
                ]);
            }
        }

        $demoSales = [
            [1, 2, 5],
            [4, 3, 4],
            [6, 2, 3],
            [7, 1, 2],
            [3, 4, 1],
            [9, 1, 0],
        ];

        foreach ($demoSales as $index => [$productIndex, $quantity, $monthsAgo]) {
            $product = $products[$productIndex];
            $soldAt = $monthsAgo === 0
                ? now()->subMinutes($index + 10)
                : now()->startOfMonth()->subMonths($monthsAgo)->addDays(3)->setTime(10, 15);
            $before = $product->stock;
            $product->decrement('stock', $quantity);
            $product->refresh();
            $sale = Sale::create([
                'sale_code' => sprintf('JUAL-DEMO-%03d', $index + 1),
                'user_id' => $admin->id,
                'total' => $product->price * $quantity,
                'status' => 'selesai',
                'sold_at' => $soldAt,
            ]);
            $sale->items()->create([
                'product_id' => $product->id,
                'product_name' => $product->name,
                'product_sku' => $product->sku,
                'quantity' => $quantity,
                'unit_price' => $product->price,
                'subtotal' => $product->price * $quantity,
            ]);
            StockMovement::create([
                'product_id' => $product->id,
                'sale_id' => $sale->id,
                'user_id' => $admin->id,
                'movement_type' => 'penjualan',
                'quantity_delta' => -$quantity,
                'stock_before' => $before,
                'stock_after' => $product->stock,
                'note' => "Penjualan {$sale->sale_code}",
            ]);
        }

        $product = $products[5];
        $before = $product->stock;
        $product->decrement('stock');
        $product->refresh();
        $canceledSale = Sale::create([
            'sale_code' => 'JUAL-DEMO-BATAL',
            'user_id' => $admin->id,
            'total' => $product->price,
            'status' => 'dibatalkan',
            'sold_at' => now()->subDays(2),
            'canceled_at' => now()->subDays(2)->addMinutes(2),
            'cancellation_reason' => 'Contoh transaksi salah input',
        ]);
        $canceledSale->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'product_sku' => $product->sku,
            'quantity' => 1,
            'unit_price' => $product->price,
            'subtotal' => $product->price,
        ]);
        StockMovement::create([
            'product_id' => $product->id,
            'sale_id' => $canceledSale->id,
            'user_id' => $admin->id,
            'movement_type' => 'penjualan',
            'quantity_delta' => -1,
            'stock_before' => $before,
            'stock_after' => $product->stock,
            'note' => "Penjualan {$canceledSale->sale_code}",
        ]);
        $soldStock = $product->stock;
        $product->increment('stock');
        $product->refresh();
        StockMovement::create([
            'product_id' => $product->id,
            'sale_id' => $canceledSale->id,
            'user_id' => $admin->id,
            'movement_type' => 'pembatalan',
            'quantity_delta' => 1,
            'stock_before' => $soldStock,
            'stock_after' => $product->stock,
            'note' => "Pembatalan {$canceledSale->sale_code}",
        ]);
    }
}
