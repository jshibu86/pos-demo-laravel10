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
    <link rel="stylesheet" href="{{ asset('vendor/fontawesome/css/fontawesome.min.css') }}">
    <link rel="stylesheet" href="{{ asset('vendor/fontawesome/css/solid.min.css') }}">
    <link rel="stylesheet" href="{{ asset('css/pos.css') }}">
</head>
<body>
<div class="no-print">
    <header class="appbar sticky-top">
        <div class="container-xxl d-flex flex-wrap align-items-center gap-2 py-2">
            <a class="d-flex align-items-center gap-2 text-decoration-none text-reset me-auto" href="{{ url('/') }}">
                <img class="brand-mark" src="{{ asset('icons/icon.svg') }}" alt="" width="38" height="38">
                <span>
                    <span class="brand-title d-block">Demo Café</span>
                    <span class="brand-sub d-block">Point of sale</span>
                </span>
            </a>

            <div class="d-flex align-items-center gap-2">
                <span id="net-badge" class="pill pill-online"><span class="dot"></span><span id="net-text">Online</span></span>
                <span id="pending-badge" class="pill pill-pending d-none"></span>
            </div>

            <div class="appbar-actions">
                <button id="btn-sync" type="button" class="btn-ghost" title="Send waiting bills now">
                    <i class="fas fa-sync-alt"></i><span class="ms-2">Sync</span>
                </button>
                <button id="btn-bills" type="button" class="btn-ghost" title="Bills on this device">
                    <i class="fas fa-receipt"></i><span class="ms-2">Bills</span>
                </button>
                <a class="btn-ghost text-decoration-none" href="{{ url('/orders') }}" title="Orders saved in Laravel">
                    <i class="fas fa-cloud-upload-alt"></i><span class="ms-2">Server orders</span>
                </a>
            </div>
        </div>
        <div id="offline-banner" class="offline-banner d-none">
            <div class="container-xxl py-2">
                <i class="fas fa-plane me-2"></i>You are offline. Bills are saved on this device and sent automatically when the internet is back.
            </div>
        </div>
    </header>

    <main class="container-xxl py-4">
        <div class="row g-4">
            <section class="col-lg-8">
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
                    <div>
                        <h1 class="h4 fw-bold mb-0">Menu</h1>
                        <div class="text-muted small">Tap an item to add it to the order</div>
                    </div>
                    <div class="search-box">
                        <i class="fas fa-search"></i>
                        <input id="search" type="search" class="form-control" placeholder="Search items" aria-label="Search items">
                    </div>
                </div>
                <div id="product-grid" class="row g-3"></div>
            </section>

            <aside class="col-lg-4">
                <div id="cart-card" class="panel sticky-lg-top" style="top: 96px;">
                    <div class="panel-head">
                        <h2 class="h6 fw-bold mb-0"><i class="fas fa-shopping-basket text-brand me-2"></i>Current order</h2>
                        <span id="cart-count" class="chip chip-neutral">0 items</span>
                    </div>

                    <div id="cart-list" class="cart-scroll"></div>

                    <div class="totals">
                        <div class="row-line"><span>Subtotal</span><span id="t-sub">₹0.00</span></div>
                        <div class="row-line"><span id="tax-label">GST</span><span id="t-tax">₹0.00</span></div>
                        <div class="grand"><span>Total</span><span id="t-total">₹0.00</span></div>

                        <div class="small fw-semibold text-muted mt-3 mb-2">Payment</div>
                        <div class="d-flex gap-2" role="radiogroup" aria-label="Payment method">
                            <input type="radio" class="btn-check" name="payment" id="pay-cash" value="cash" autocomplete="off" checked>
                            <label class="pay-label" for="pay-cash"><i class="fas fa-money-bill-wave d-block mb-1"></i>Cash</label>
                            <input type="radio" class="btn-check" name="payment" id="pay-upi" value="upi" autocomplete="off">
                            <label class="pay-label" for="pay-upi"><i class="fas fa-mobile-alt d-block mb-1"></i>UPI</label>
                            <input type="radio" class="btn-check" name="payment" id="pay-card" value="card" autocomplete="off">
                            <label class="pay-label" for="pay-card"><i class="fas fa-credit-card d-block mb-1"></i>Card</label>
                        </div>

                        <button id="btn-bill" type="button" class="btn-bill mt-3" disabled>
                            <i class="fas fa-receipt"></i><span>Generate bill</span><span id="bill-amount" class="opacity-75"></span>
                        </button>
                        <div class="text-center mt-1">
                            <button id="btn-clear" type="button" class="btn-link-quiet" disabled><i class="fas fa-eraser me-1"></i>Clear order</button>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    </main>

    <!-- Phone: total and shortcut to the order -->
    <div class="mobile-bar d-lg-none">
        <div class="me-auto">
            <div id="mb-count" class="small text-muted">0 items</div>
            <div id="mb-total" class="fw-bold fs-5">₹0.00</div>
        </div>
        <button id="btn-review" type="button" class="btn btn-primary rounded-pill px-4" disabled>
            Review order <i class="fas fa-chevron-up ms-1"></i>
        </button>
    </div>

    <!-- Bill preview -->
    <div class="modal fade" id="receipt-modal" tabindex="-1" aria-labelledby="receipt-title" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header border-0 pb-2">
                    <div>
                        <h5 class="modal-title fw-bold" id="receipt-title"><i class="fas fa-check-circle text-success me-2"></i>Bill ready</h5>
                        <div id="receipt-status" class="mt-1"></div>
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body receipt-stage" id="receipt-body"></div>
                <div class="modal-footer border-0">
                    <button type="button" class="btn btn-outline-secondary rounded-pill px-4" data-bs-dismiss="modal">Close</button>
                    <button id="btn-print" type="button" class="btn btn-primary rounded-pill px-4"><i class="fas fa-print me-2"></i>Print bill</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Bills on this device -->
    <div class="modal fade" id="bills-modal" tabindex="-1" aria-labelledby="bills-title" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title fw-bold" id="bills-title"><i class="fas fa-receipt text-brand me-2"></i>Bills on this device</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body p-0">
                    <div class="table-responsive">
                        <table class="table table-modern align-middle">
                            <thead><tr><th class="ps-4">Bill no</th><th>Time</th><th class="text-end">Total</th><th>Status</th><th></th></tr></thead>
                            <tbody id="bills-body"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div class="toast-container toast-lift position-fixed bottom-0 end-0 p-3" style="z-index: 1090;">
        <div id="toast" class="toast" role="status" aria-live="polite">
            <div class="toast-body d-flex align-items-center gap-2"><i id="toast-icon" class="fas fa-check-circle text-success"></i><span id="toast-body"></span></div>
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
