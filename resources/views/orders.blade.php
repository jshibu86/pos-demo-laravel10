<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="refresh" content="5">
    <title>Server orders</title>
    <meta name="theme-color" content="#212529">
    <link rel="manifest" href="{{ asset('manifest.webmanifest') }}">
    <link rel="icon" type="image/svg+xml" href="{{ asset('icons/icon.svg') }}">
    <link rel="icon" type="image/png" sizes="32x32" href="{{ asset('icons/favicon-32.png') }}">
    <link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
    <link rel="stylesheet" href="{{ asset('vendor/bootstrap/bootstrap.min.css') }}">
</head>
<body class="bg-light">
<div class="container py-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 class="h4 mb-0">Orders saved in Laravel</h1>
        <div class="d-flex align-items-center gap-3">
            <small class="text-muted">Refreshes every 5 seconds</small>
            <a class="btn btn-sm btn-primary" href="{{ url('/') }}">Back to POS</a>
        </div>
    </div>

    <div class="card shadow-sm">
        <div class="table-responsive">
            <table class="table table-striped align-middle mb-0">
                <thead class="table-light">
                <tr><th>Bill no</th><th>Time</th><th>Items</th><th>Payment</th><th class="text-end">Total</th></tr>
                </thead>
                <tbody>
                @forelse ($orders as $order)
                    <tr>
                        <td>{{ $order->bill_no }}</td>
                        <td>{{ $order->billed_at->format('d M Y, h:i A') }}</td>
                        <td>{{ $order->items_count }}</td>
                        <td class="text-uppercase">{{ $order->payment_method }}</td>
                        <td class="text-end">₹{{ number_format($order->total, 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="5" class="text-muted">No bills have reached the server yet.</td></tr>
                @endforelse
                </tbody>
            </table>
        </div>
    </div>
</div>
</body>
</html>
