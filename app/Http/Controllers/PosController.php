<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PosController extends Controller
{
    /** Must match TAX_PERCENT in public/js/pos.js, because the printed bill and the saved bill must agree. */
    private const TAX_PERCENT = 5;

    public function index()
    {
        return view('pos');
    }

    /** Page that proves the bills reached Laravel. */
    public function orders()
    {
        $orders = Order::withCount('items')->latest('billed_at')->limit(50)->get();

        return view('orders', compact('orders'));
    }

    /** The app downloads this list and keeps a copy on the device. */
    public function products(): JsonResponse
    {
        return response()->json(
            Product::orderBy('name')->get()->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'price' => (float) $p->price,
            ])->values()
        );
    }

    /** Receives one bill. Safe to call again with the same client_id. */
    public function storeOrder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'client_id' => ['required', 'uuid'],
            'bill_no' => ['required', 'string', 'max:40'],
            'payment_method' => ['nullable', 'in:cash,card,upi'],
            'billed_at' => ['nullable', 'date'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['nullable', 'integer'],
            'items.*.name' => ['required', 'string', 'max:120'],
            'items.*.price' => ['required', 'numeric', 'min:0'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:999'],
        ]);

        if ($existing = Order::where('client_id', $data['client_id'])->first()) {
            return $this->saved($existing, true);
        }

        // Whole paise, so the totals match the printed bill to the paisa.
        $subtotal = 0;
        $rows = [];
        foreach ($data['items'] as $item) {
            $price = (int) round($item['price'] * 100);
            $line = $price * (int) $item['qty'];
            $subtotal += $line;
            $rows[] = [
                'product_id' => $item['product_id'] ?? null,
                'name' => $item['name'],
                'price' => $price / 100,
                'qty' => (int) $item['qty'],
                'line_total' => $line / 100,
            ];
        }
        $tax = intdiv($subtotal * self::TAX_PERCENT + 50, 100);

        try {
            $order = DB::transaction(function () use ($data, $rows, $subtotal, $tax) {
                $order = Order::create([
                    'client_id' => $data['client_id'],
                    'bill_no' => $data['bill_no'],
                    'payment_method' => $data['payment_method'] ?? 'cash',
                    'subtotal' => $subtotal / 100,
                    'tax' => $tax / 100,
                    'total' => ($subtotal + $tax) / 100,
                    'billed_at' => isset($data['billed_at'])
                        ? Carbon::parse($data['billed_at'])->setTimezone(config('app.timezone'))
                        : now(),
                ]);
                $order->items()->createMany($rows);

                return $order;
            });
        } catch (QueryException $e) {
            // Two retries of the same bill arrived together: the second one lost the race.
            if ($existing = Order::where('client_id', $data['client_id'])->first()) {
                return $this->saved($existing, true);
            }
            throw $e;
        }

        return $this->saved($order, false);
    }

    private function saved(Order $order, bool $duplicate): JsonResponse
    {
        return response()->json([
            'id' => $order->id,
            'bill_no' => $order->bill_no,
            'duplicate' => $duplicate,
        ], $duplicate ? 200 : 201);
    }
}
