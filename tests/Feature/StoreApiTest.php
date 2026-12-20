<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class StoreApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_session_login_and_protected_api(): void
    {
        $this->createUser();
        $this->getJson('/api/dashboard')->assertUnauthorized();

        $this->postJson('/api/login', ['username' => 'admin', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.username', 'admin');

        $this->getJson('/api/session')->assertOk()->assertJsonPath('user.name', 'Admin Koperasi');
        $this->getJson('/api/dashboard')->assertOk()->assertJsonStructure([
            'data' => ['products', 'inventory_value', 'today', 'monthly_sales', 'recent_sales'],
        ]);
    }

    public function test_products_can_be_searched_restocked_and_reported_at_their_own_minimum(): void
    {
        $this->authenticate();
        $product = $this->product(['name' => 'Buku Praktikum', 'stock' => 3, 'minimum_stock' => 5]);

        $this->getJson('/api/products?search=praktikum')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.stock_status', 'menipis');
        $this->getJson('/api/stock/low')
            ->assertOk()
            ->assertJsonFragment(['id' => $product->id, 'minimum_stock' => 5]);

        $this->postJson("/api/products/{$product->id}/restock", ['quantity' => 4, 'note' => 'Barang masuk'])
            ->assertCreated()
            ->assertJsonPath('data.stock', 7)
            ->assertJsonPath('data.stock_status', 'tersedia');

        $this->getJson("/api/products/{$product->id}/history")
            ->assertOk()
            ->assertJsonCount(0, 'data');
        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonCount(1, 'stock_movements');
    }

    public function test_sale_cannot_exceed_stock_and_cancellation_restores_stock_without_erasing_history(): void
    {
        $this->authenticate();
        $product = $this->product(['stock' => 2, 'minimum_stock' => 2]);

        $this->postJson('/api/sales', [
            'items' => [['product_id' => $product->id, 'quantity' => 3]],
        ])->assertUnprocessable()->assertJsonPath('message', "Jumlah Buku Tulis melebihi stok tersedia (2).");
        $this->assertSame(2, $product->fresh()->stock);
        $this->assertDatabaseCount('sales', 0);

        $saleResponse = $this->postJson('/api/sales', [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ])->assertCreated()
            ->assertJsonPath('data.total', '10000.00')
            ->assertJsonPath('data.items.0.quantity', 2);
        $saleId = $saleResponse->json('data.id');
        $this->assertSame(0, $product->fresh()->stock);

        $this->postJson('/api/sales', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertUnprocessable()->assertJsonPath('message', 'Stok Buku Tulis habis dan barang tidak dapat dijual.');

        $this->putJson("/api/sales/{$saleId}/cancel", ['reason' => 'Salah input kasir'])
            ->assertOk()
            ->assertJsonPath('data.status', 'dibatalkan');
        $this->assertSame(2, $product->fresh()->stock);

        $this->getJson("/api/products/{$product->id}/history")
            ->assertOk()
            ->assertJsonPath('data.0.status', 'dibatalkan');
        $this->assertDatabaseCount('sales', 1);
        $this->assertDatabaseHas('stock_movements', [
            'sale_id' => $saleId,
            'movement_type' => 'pembatalan',
            'quantity_delta' => 2,
            'stock_after' => 2,
        ]);

        $this->putJson("/api/sales/{$saleId}/cancel")->assertUnprocessable();
        $this->assertSame(2, $product->fresh()->stock);
    }

    public function test_ai_is_budget_bounded_and_only_uses_in_stock_products(): void
    {
        $this->authenticate();
        $tooLittleStock = $this->product(['name' => 'Pulpen', 'price' => 10000, 'stock' => 1]);
        $tooExpensive = $this->product(['name' => 'Buku', 'price' => 15000, 'stock' => 5]);
        $allowed = $this->product(['name' => 'Pensil', 'price' => 12000, 'stock' => 2]);
        $hallucinatedId = 9999;

        config([
            'services.omni.api_key' => 'test-key',
            'services.omni.model' => 'auto',
            'services.omni.base_url' => 'https://omni.example.test/v1',
        ]);
        Http::fake(['*' => Http::response([
            'choices' => [[
                'message' => ['content' => json_encode([
                    'suggestions' => [
                        ['product_id' => $tooLittleStock->id, 'quantity' => 2, 'reason' => 'stok tidak cukup'],
                        ['product_id' => $tooExpensive->id, 'quantity' => 2, 'reason' => 'melebihi budget'],
                        ['product_id' => $allowed->id, 'quantity' => 1, 'reason' => 'sesuai anggaran'],
                        ['product_id' => $hallucinatedId, 'quantity' => 1, 'reason' => 'barang fiktif'],
                    ],
                ])],
            ]],
        ])]);

        $this->postJson('/api/ai/suggest', ['need' => 'Alat tulis untuk kelas', 'budget' => 20000])
            ->assertOk()
            ->assertJsonPath('total', 12000)
            ->assertJsonCount(1, 'suggestions')
            ->assertJsonPath('suggestions.0.product_id', $allowed->id)
            ->assertJsonPath('suggestions.0.reason', 'Stok tersedia dan masih sesuai anggaran.');

        Http::assertSent(fn ($request) => $request->url() === 'https://omni.example.test/v1/chat/completions'
            && $request['model'] === 'auto'
            && str_contains($request['messages'][0]['content'], 'Batas topik hanya'));
    }

    public function test_ai_fallback_keeps_manual_product_search_available(): void
    {
        $this->authenticate();
        $product = $this->product(['stock' => 4]);
        config(['services.omni.api_key' => null, 'services.omni.model' => null]);

        $this->postJson('/api/ai/suggest', ['need' => 'Pulpen untuk kelas', 'budget' => 20000])
            ->assertStatus(503)
            ->assertJsonPath('fallback', true)
            ->assertJsonPath('message', 'AI belum dikonfigurasi. Isi OMNI_API_KEY di .env, atau lanjutkan dengan pilihan manual.')
            ->assertJsonFragment(['id' => $product->id]);
    }

    public function test_rejected_omni_key_returns_a_clear_fallback_message(): void
    {
        $this->authenticate();
        $this->product(['stock' => 4]);
        config([
            'services.omni.api_key' => 'invalid-test-key',
            'services.omni.model' => 'auto',
            'services.omni.base_url' => 'https://omni.example.test/v1',
        ]);
        Http::fake(['*' => Http::response(['error' => 'Unauthorized'], 401)]);

        $this->postJson('/api/ai/suggest', ['need' => 'Pulpen untuk kelas', 'budget' => 20000])
            ->assertStatus(502)
            ->assertJsonPath('fallback', true)
            ->assertJsonPath('message', 'Kunci Omni tidak valid atau tidak memiliki akses. Periksa OMNI_API_KEY.');
    }

    public function test_ai_rejects_unrelated_questions_without_calling_omni(): void
    {
        $this->authenticate();
        Http::fake();

        $this->postJson('/api/ai/suggest', ['need' => 'Apa ibu kota Jepang?', 'budget' => 30000])
            ->assertUnprocessable()
            ->assertJsonPath('out_of_scope', true)
            ->assertJsonPath('message', 'Pertanyaan di luar cakupan. Asisten ini hanya membantu soal barang, stok, harga, belanja, dan transaksi koperasi.');

        Http::assertNothingSent();
    }

    public function test_ai_honors_omni_out_of_scope_classification(): void
    {
        $this->authenticate();
        $this->product(['stock' => 4]);
        config([
            'services.omni.api_key' => 'test-key',
            'services.omni.model' => 'auto',
            'services.omni.base_url' => 'https://omni.example.test/v1',
        ]);
        Http::fake(['*' => Http::response([
            'choices' => [[
                'message' => ['content' => json_encode([
                    'out_of_scope' => true,
                    'message' => 'The user requested a poem.',
                    'suggestions' => [],
                ])],
            ]],
        ])]);

        $this->postJson('/api/ai/suggest', ['need' => 'Buat puisi koperasi bertema politik', 'budget' => 30000])
            ->assertUnprocessable()
            ->assertJsonPath('out_of_scope', true);
    }

    private function authenticate(): void
    {
        $this->createUser();
        $this->postJson('/api/login', ['username' => 'admin', 'password' => 'password'])->assertOk();
    }

    private function createUser(): User
    {
        return User::create([
            'name' => 'Admin Koperasi',
            'username' => 'admin',
            'email' => 'admin@example.test',
            'password' => 'password',
        ]);
    }

    private function product(array $overrides = []): Product
    {
        static $counter = 0;
        $counter++;

        return Product::create(array_merge([
            'sku' => sprintf('BRG-TEST-%03d', $counter),
            'name' => 'Buku Tulis',
            'category' => 'Alat tulis',
            'price' => 5000,
            'stock' => 10,
            'minimum_stock' => 5,
        ], $overrides));
    }
}
