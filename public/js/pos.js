(() => {
  const TAX_PERCENT = 5; // keep equal to PosController::TAX_PERCENT
  const SHOP = { name: 'Demo Café', address: '12, Celebration Street, Chennai 600040', phone: '+91 98765 43210' };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '₹' + Number(n).toFixed(2);

  let products = [];
  const cart = new Map(); // product id -> { id, name, price, qty }
  let syncing = false;

  // crypto.randomUUID() is missing on plain http, so fall back to getRandomValues.
  function newId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0'));
    return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
  }

  function toast(msg) {
    $('toast-body').textContent = msg;
    bootstrap.Toast.getOrCreateInstance($('toast'), { delay: 3500 }).show();
  }

  /* ---------- menu ---------- */
  async function loadProducts() {
    try {
      const res = await fetch('/api/products', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('bad response');
      products = await res.json();
      await db.transaction('rw', db.products, async () => {
        await db.products.clear();
        await db.products.bulkPut(products);
      });
    } catch {
      products = await db.products.orderBy('name').toArray(); // offline: use the saved copy
    }
    renderProducts();
  }

  function renderProducts() {
    const q = $('search').value.trim().toLowerCase();
    const list = products.filter((p) => p.name.toLowerCase().includes(q));
    if (!products.length) {
      $('product-grid').innerHTML = '<div class="col-12"><div class="alert alert-warning mb-0">No menu on this device yet. Open the app once while online.</div></div>';
      return;
    }
    $('product-grid').innerHTML = list.map((p) => `
      <div class="col-6 col-md-4 col-xl-3">
        <button type="button" class="btn btn-outline-primary w-100 h-100 py-3 product-btn" data-id="${p.id}">
          <div class="fw-semibold">${esc(p.name)}</div>
          <div class="small">${money(p.price)}</div>
        </button>
      </div>`).join('') || '<div class="col-12 text-muted">No item matches.</div>';
  }

  /* ---------- cart ---------- */
  // Whole paise, same maths as the server, so the printed bill equals the saved bill.
  function totals() {
    let sub = 0;
    cart.forEach((i) => { sub += Math.round(i.price * 100) * i.qty; });
    const tax = Math.floor((sub * TAX_PERCENT + 50) / 100);
    return { sub, tax, total: sub + tax };
  }

  function renderCart() {
    const items = [...cart.values()];
    $('cart-list').innerHTML = items.length
      ? items.map((i) => `
        <li class="list-group-item d-flex align-items-center gap-2">
          <div class="flex-grow-1">
            <div class="fw-semibold">${esc(i.name)}</div>
            <div class="small text-muted">${money(i.price)} each</div>
          </div>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-secondary" data-act="dec" data-id="${i.id}" aria-label="Less">−</button>
            <span class="btn btn-light disabled px-3">${i.qty}</span>
            <button class="btn btn-outline-secondary" data-act="inc" data-id="${i.id}" aria-label="More">+</button>
          </div>
          <div class="text-end" style="min-width:4.5rem">${money(i.price * i.qty)}</div>
        </li>`).join('')
      : '<li class="list-group-item text-muted">Tap an item to add it.</li>';

    const t = totals();
    $('t-sub').textContent = money(t.sub / 100);
    $('t-tax').textContent = money(t.tax / 100);
    $('t-total').textContent = money(t.total / 100);
    $('tax-label').textContent = `GST ${TAX_PERCENT}%`;
    $('btn-bill').disabled = !items.length;
    $('btn-clear').disabled = !items.length;
  }

  function change(id, delta) {
    const line = cart.get(id);
    if (!line) return;
    line.qty += delta;
    if (line.qty <= 0) cart.delete(id);
    renderCart();
  }

  /* ---------- bill ---------- */
  function receiptHtml(o) {
    const rows = o.items.map((i) => `
      <tr><td>${esc(i.name)}<br><small>${i.qty} x ${money(i.price)}</small></td>
          <td class="text-end align-top">${money(i.price * i.qty)}</td></tr>`).join('');
    return `
      <div class="receipt">
        <div class="text-center">
          <strong>${esc(SHOP.name)}</strong><br>${esc(SHOP.address)}<br>${esc(SHOP.phone)}
        </div>
        <hr>
        <div>Bill no: <strong>${esc(o.billNo)}</strong></div>
        <div>${new Date(o.createdAt).toLocaleString('en-IN')}</div>
        <hr>
        <table class="w-100">${rows}</table>
        <hr>
        <table class="w-100">
          <tr><td>Subtotal</td><td class="text-end">${money(o.subtotal)}</td></tr>
          <tr><td>GST ${TAX_PERCENT}%</td><td class="text-end">${money(o.tax)}</td></tr>
          <tr class="fs-6 fw-bold"><td>TOTAL</td><td class="text-end">${money(o.total)}</td></tr>
          <tr><td>Paid by</td><td class="text-end text-uppercase">${esc(o.payment)}</td></tr>
        </table>
        <hr>
        <div class="text-center">Thank you, visit again!</div>
      </div>`;
  }

  function showReceipt(o) {
    const html = receiptHtml(o);
    $('receipt-body').innerHTML = html;
    $('print-area').innerHTML = html;
    bootstrap.Modal.getOrCreateInstance($('receipt-modal')).show();
  }

  async function generateBill() {
    if (!cart.size) return;
    const t = totals();
    const clientId = newId();
    const now = new Date();
    const yymmdd = now.toISOString().slice(2, 10).replace(/-/g, '');
    const order = {
      clientId,
      billNo: `B${yymmdd}-${clientId.slice(0, 4).toUpperCase()}`,
      items: [...cart.values()].map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
      subtotal: t.sub / 100,
      tax: t.tax / 100,
      total: t.total / 100,
      payment: $('payment').value,
      status: 'pending', // saved on this device first; sent to Laravel right after
      createdAt: now.getTime(),
    };
    order.id = await db.orders.add(order);

    cart.clear();
    renderCart();
    showReceipt(order);
    await refreshStatus();

    navigator.serviceWorker?.getRegistration()
      .then((reg) => reg && reg.sync && reg.sync.register('sync-orders'))
      .catch(() => {});
    sync();
  }

  /* ---------- sending ---------- */
  async function sync(manual = false) {
    if (syncing) return;
    syncing = true;
    try {
      const sent = await flushOrders();
      const left = await db.orders.where('status').equals('pending').count();
      if (sent) toast(`${sent} bill${sent > 1 ? 's' : ''} sent to the server.`);
      else if (manual) toast(left ? 'Still offline. Your bills are safe on this device.' : 'Nothing to send. All bills are on the server.');
    } finally {
      syncing = false;
      await refreshStatus();
    }
  }

  async function refreshStatus() {
    const online = navigator.onLine;
    const net = $('net-badge');
    net.textContent = online ? 'Online' : 'Offline';
    net.className = 'badge ' + (online ? 'text-bg-success' : 'text-bg-danger');

    const pending = await db.orders.where('status').equals('pending').count();
    const p = $('pending-badge');
    p.textContent = `${pending} waiting to send`;
    p.classList.toggle('d-none', !pending);
    if (!$('bills-modal').classList.contains('show')) return;
    renderBills();
  }

  /* ---------- bills list ---------- */
  const STATUS = {
    pending: '<span class="badge text-bg-warning">Waiting to send</span>',
    synced: '<span class="badge text-bg-success">Sent</span>',
    failed: '<span class="badge text-bg-danger">Rejected</span>',
  };

  async function renderBills() {
    const list = await db.orders.orderBy('createdAt').reverse().limit(30).toArray();
    $('bills-body').innerHTML = list.length
      ? list.map((o) => `
        <tr>
          <td>${esc(o.billNo)}</td>
          <td>${new Date(o.createdAt).toLocaleString('en-IN')}</td>
          <td class="text-end">${money(o.total)}</td>
          <td>${STATUS[o.status] || ''}</td>
          <td class="text-end"><button class="btn btn-sm btn-outline-primary" data-reprint="${o.id}">Reprint</button></td>
        </tr>`).join('')
      : '<tr><td colspan="5" class="text-muted">No bills yet.</td></tr>';
  }

  /* ---------- wiring ---------- */
  $('product-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.product-btn');
    if (!btn) return;
    const p = products.find((x) => x.id === Number(btn.dataset.id));
    if (!p) return;
    const line = cart.get(p.id);
    if (line) line.qty++; else cart.set(p.id, { id: p.id, name: p.name, price: p.price, qty: 1 });
    renderCart();
  });

  $('cart-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) change(Number(b.dataset.id), b.dataset.act === 'inc' ? 1 : -1);
  });

  $('search').addEventListener('input', renderProducts);
  $('btn-bill').addEventListener('click', generateBill);
  $('btn-clear').addEventListener('click', () => { cart.clear(); renderCart(); });
  $('btn-sync').addEventListener('click', () => sync(true));
  $('btn-print').addEventListener('click', () => window.print());
  $('btn-bills').addEventListener('click', async () => {
    await renderBills();
    bootstrap.Modal.getOrCreateInstance($('bills-modal')).show();
  });
  $('bills-body').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-reprint]');
    if (!b) return;
    const order = await db.orders.get(Number(b.dataset.reprint));
    if (!order) return;
    bootstrap.Modal.getOrCreateInstance($('bills-modal')).hide();
    showReceipt(order);
  });

  window.addEventListener('online', () => { refreshStatus(); sync(); });
  window.addEventListener('offline', refreshStatus);
  setInterval(() => { if (navigator.onLine) sync(); }, 20000); // also retry while the page stays open

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', refreshStatus);
  }

  renderCart();
  refreshStatus();
  loadProducts().then(() => sync());
})();
