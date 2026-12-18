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
    <link rel="stylesheet" href="{{ asset('vendor/fontawesome/css/fontawesome.min.css') }}">
    <link rel="stylesheet" href="{{ asset('vendor/fontawesome/css/solid.min.css') }}">
    <link rel="stylesheet" href="{{ asset('css/pos.css') }}">
</head>
<body>
<header class="appbar sticky-top">
    <div class="container-xxl d-flex flex-wrap align-items-center gap-2 py-2">
        <a class="d-flex align-items-center gap-2 text-decoration-none text-reset me-auto" href="{{ url('/') }}">
            <img class="brand-mark" src="{{ asset('icons/icon.svg') }}" alt="" width="38" height="38">
            <span>
                <span class="brand-title d-block">Demo Café</span>
                <span class="brand-sub d-block">Server orders</span>
            </span>
        </a>
        <span class="small text-muted d-none d-sm-inline"><i class="fas fa-sync-alt me-1"></i>Refreshes every 5 seconds</span>
        <a class="btn btn-primary rounded-pill px-3" href="{{ url('/') }}"><i class="fas fa-cash-register me-2"></i>Back to POS</a>
    </div>
</header>

<main class="container-xxl py-4">
    <div class="row g-3 mb-4">
        <div class="col-6 col-md-4">
            <div class="stat d-flex align-items-center gap-3">
                <span class="ico"><i class="fas fa-receipt"></i></span>
                <div><div class="label">Bills saved</div><div class="value">{{ $orders->count() }}</div></div>
            </div>
        </div>
        <div class="col-6 col-md-4">
            <div class="stat d-flex align-items-center gap-3">
                <span class="ico"><i class="fas fa-money-bill-wave"></i></span>
                <div><div class="label">Sales total</div><div class="value">₹{{ number_format($orders->sum('total'), 2) }}</div></div>
            </div>
        </div>
        <div class="col-12 col-md-4">
            <div class="stat d-flex align-items-center gap-3">
                <span class="ico"><i class="fas fa-clock"></i></span>
                <div><div class="label">Latest bill</div><div class="value fs-5">{{ $orders->first()?->billed_at->format('d M, h:i A') ?? 'None yet' }}</div></div>
            </div>
        </div>
    </div>

    <div class="panel">
        <div class="panel-head">
            <h1 class="h6 fw-bold mb-0"><i class="fas fa-cloud-upload-alt text-brand me-2"></i>Orders saved in Laravel</h1>
            <span class="chip chip-neutral">Latest 50</span>
        </div>
        <div class="table-responsive">
            <table class="table table-modern align-middle">
                <thead>
                <tr><th class="ps-4">Bill no</th><th>Time</th><th>Items</th><th>Payment</th><th class="text-end pe-4">Total</th></tr>
                </thead>
                <tbody>
                @forelse ($orders as $order)
                    <tr>
                        <td class="ps-4 fw-semibold">{{ $order->bill_no }}</td>
                        <td>{{ $order->billed_at->format('d M Y, h:i A') }}</td>
                        <td>{{ $order->items_count }}</td>
                        <td><span class="chip chip-neutral text-uppercase">{{ $order->payment_method }}</span></td>
                        <td class="text-end pe-4 fw-semibold">₹{{ number_format($order->total, 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="5" class="text-center text-muted py-5"><i class="fas fa-inbox d-block fs-3 mb-2"></i>No bills have reached the server yet.</td></tr>
                @endforelse
                </tbody>
            </table>
        </div>
    </div>
</main>
</body>
</html>
