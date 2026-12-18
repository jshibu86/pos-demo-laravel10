<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Demo POS</title>
    <meta name="theme-color" content="#212529">
    <link rel="manifest" href="{{ asset('manifest.webmanifest') }}">
    <link rel="icon" type="image/svg+xml" href="{{ asset('icons/icon.svg') }}">
    <link rel="icon" type="image/png" sizes="32x32" href="{{ asset('icons/favicon-32.png') }}">
    <link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
    <link rel="stylesheet" href="{{ asset('vendor/bootstrap/bootstrap.min.css') }}">
    <style>
        .product-btn { min-height: 76px; }
        #print-area { display: none; }
        .receipt { font-family: "Courier New", monospace; font-size: 13px; line-height: 1.35; }
        .receipt hr { margin: .5rem 0; border-top: 1px dashed #000; opacity: 1; }
        #receipt-body .receipt { max-width: 320px; margin: 0 auto; }
        @media print {
            .no-print, .modal-backdrop { display: none !important; }
            #print-area { display: block !important; }
            #print-area .receipt { width: 72mm; margin: 0 auto; }
            @page { margin: 4mm; }
            body { background: #fff !important; }
        }
    </style>
</head>
<body class="bg-light">
<div class="no-print">
    <nav class="navbar navbar-dark bg-dark sticky-top">
        <div class="container-fluid gap-2">
            <span class="navbar-brand mb-0 h1">Demo Café POS</span>
            <div class="d-flex flex-wrap align-items-center gap-2 ms-auto">
                <span id="net-badge" class="badge text-bg-secondary">...</span>
                <span id="pending-badge" class="badge text-bg-warning d-none"></span>
                <button id="btn-sync" type="button" class="btn btn-sm btn-outline-light">Sync now</button>
                <button id="btn-bills" type="button" class="btn btn-sm btn-outline-light">Bills</button>
                <a class="btn btn-sm btn-outline-light" href="{{ url('/orders') }}">Server orders</a>
            </div>
        </div>
    </nav>

    <main class="container-fluid py-3">
        <div class="row g-3">
            <div class="col-lg-8">
                <input id="search" type="search" class="form-control mb-3" placeholder="Search item...">
                <div id="product-grid" class="row g-2"></div>
            </div>

            <div class="col-lg-4">
                <div class="card shadow-sm sticky-lg-top" style="top: 72px;">
                    <div class="card-header fw-semibold">Current order</div>
                    <ul id="cart-list" class="list-group list-group-flush"></ul>
                    <div class="card-body">
                        <div class="d-flex justify-content-between"><span>Subtotal</span><span id="t-sub">₹0.00</span></div>
                        <div class="d-flex justify-content-between"><span id="tax-label">GST</span><span id="t-tax">₹0.00</span></div>
                        <div class="d-flex justify-content-between fs-5 fw-bold border-top mt-2 pt-2"><span>Total</span><span id="t-total">₹0.00</span></div>

                        <label for="payment" class="form-label mt-3 mb-1">Payment</label>
                        <select id="payment" class="form-select">
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="card">Card</option>
                        </select>

                        <div class="d-grid gap-2 mt-3">
                            <button id="btn-bill" type="button" class="btn btn-success btn-lg" disabled>Generate bill</button>
                            <button id="btn-clear" type="button" class="btn btn-outline-secondary" disabled>Clear order</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </main>

    <!-- Bill preview -->
    <div class="modal fade" id="receipt-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header"><h5 class="modal-title">Bill</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
                <div class="modal-body" id="receipt-body"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
                    <button id="btn-print" type="button" class="btn btn-primary">Print bill</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Bills on this device -->
    <div class="modal fade" id="bills-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header"><h5 class="modal-title">Bills on this device</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
                <div class="modal-body p-0">
                    <div class="table-responsive">
                        <table class="table table-sm align-middle mb-0">
                            <thead class="table-light"><tr><th>Bill no</th><th>Time</th><th class="text-end">Total</th><th>Status</th><th></th></tr></thead>
                            <tbody id="bills-body"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div class="toast-container position-fixed bottom-0 end-0 p-3">
        <div id="toast" class="toast" role="status" aria-live="polite">
            <div class="toast-body" id="toast-body"></div>
        </div>
    </div>
</div>

<!-- Only this is printed -->
<div id="print-area"></div>

<script src="{{ asset('vendor/bootstrap/bootstrap.bundle.min.js') }}"></script>
<script src="{{ asset('vendor/dexie.min.js') }}"></script>
<script src="{{ asset('js/outbox.js') }}"></script>
<script src="{{ asset('js/pos.js') }}"></script>
</body>
</html>
