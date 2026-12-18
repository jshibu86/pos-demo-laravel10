(() => {
    const TAX_PERCENT = 5; // keep equal to PosController::TAX_PERCENT
    const SHOP = {
        name: "Demo Café",
        address: "12, Celebration Street, Chennai 600040",
        phone: "+91 98765 43210",
    };

    const $ = (id) => document.getElementById(id);
    const esc = (s) =>
        String(s).replace(
            /[&<>"']/g,
            (c) =>
                ({
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;",
                })[c],
        );
    const money = (n) => "₹" + Number(n).toFixed(2);
    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

    let products = [];
    const cart = new Map(); // product id -> { id, name, price, qty }
    let syncing = false;
    let receiptId = null; // bill currently shown in the preview

    // crypto.randomUUID() is missing on plain http, so fall back to getRandomValues.
    function newId() {
        if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
        const b = crypto.getRandomValues(new Uint8Array(16));
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        const h = Array.from(b, (x) => x.toString(16).padStart(2, "0"));
        return `${h.slice(0, 4).join("")}-${h.slice(4, 6).join("")}-${h.slice(6, 8).join("")}-${h.slice(8, 10).join("")}-${h.slice(10).join("")}`;
    }

    function toast(msg, icon = "fa-check-circle", tone = "text-success") {
        $("toast-body").textContent = msg;
        $("toast-icon").className = `fas ${icon} ${tone}`;
        bootstrap.Toast.getOrCreateInstance($("toast"), { delay: 3500 }).show();
    }

    // Font Awesome 5 icon for a menu item, chosen from its name.
    const ICONS = [
        ["cold coffee", "fa-glass-whiskey"],
        ["coffee", "fa-coffee"],
        ["tea", "fa-mug-hot"],
        ["cold drink", "fa-glass-martini-alt"],
        ["water", "fa-tint"],
        ["samosa", "fa-pepper-hot"],
        ["puff", "fa-stroopwafel"],
        ["sandwich", "fa-bread-slice"],
        ["burger", "fa-hamburger"],
        ["pizza", "fa-pizza-slice"],
        ["brownie", "fa-cookie"],
        ["cookie", "fa-cookie-bite"],
    ];
    const iconFor = (name) =>
        (ICONS.find(([k]) => name.toLowerCase().includes(k)) || [
            0,
            "fa-utensils",
        ])[1];

    /* ---------- menu ---------- */
    async function loadProducts() {
        try {
            const res = await fetch("/api/products", {
                headers: { Accept: "application/json" },
            });
            if (!res.ok) throw new Error("bad response");
            products = await res.json();
            await db.transaction("rw", db.products, async () => {
                await db.products.clear();
                await db.products.bulkPut(products);
            });
        } catch {
            products = await db.products.orderBy("name").toArray(); // offline: use the saved copy
        }
        renderProducts();
    }

    function renderProducts() {
        const q = $("search").value.trim().toLowerCase();
        if (!products.length) {
            $("product-grid").innerHTML =
                '<div class="col-12"><div class="alert alert-warning mb-0"><i class="fas fa-exclamation-triangle me-2"></i>No menu on this device yet. Open the app once while online.</div></div>';
            return;
        }
        const list = products.filter((p) => p.name.toLowerCase().includes(q));
        $("product-grid").innerHTML =
            list
                .map(
                    (p) => `
      <div class="col-6 col-md-4 col-xl-3">
        <button type="button" class="product-tile product-btn" data-id="${p.id}">
          <span class="tile-qty"></span>
          <span class="product-ico"><i class="fas ${iconFor(p.name)}"></i></span>
          <span class="product-name">${esc(p.name)}</span>
          <span class="product-price">${money(p.price)}</span>
        </button>
      </div>`,
                )
                .join("") ||
            '<div class="col-12 text-muted py-4 text-center"><i class="fas fa-search d-block fs-3 mb-2"></i>No item matches your search.</div>';
        updateTiles();
    }

    // Show how many of each item is in the order, right on its tile.
    function updateTiles() {
        document.querySelectorAll(".product-tile").forEach((el) => {
            const line = cart.get(Number(el.dataset.id));
            el.classList.toggle("in-cart", !!line);
            el.querySelector(".tile-qty").textContent = line ? line.qty : "";
        });
    }

    /* ---------- order ---------- */
    // Whole paise, same maths as the server, so the printed bill equals the saved bill.
    function totals() {
        let sub = 0;
        cart.forEach((i) => {
            sub += Math.round(i.price * 100) * i.qty;
        });
        const tax = Math.floor((sub * TAX_PERCENT + 50) / 100);
        return { sub, tax, total: sub + tax };
    }

    function renderCart() {
        const items = [...cart.values()];
        const count = items.reduce((n, i) => n + i.qty, 0);

        $("cart-list").innerHTML = items.length
            ? items
                  .map(
                      (i) => `
        <div class="cart-line">
          <div class="flex-grow-1 min-w-0">
            <div class="fw-semibold text-truncate">${esc(i.name)}</div>
            <div class="small text-muted">${money(i.price)} each</div>
          </div>
          <div class="qty">
            <button type="button" data-act="dec" data-id="${i.id}" aria-label="Remove one ${esc(i.name)}"><i class="fas ${i.qty === 1 ? "fa-trash-alt" : "fa-minus"}"></i></button>
            <span>${i.qty}</span>
            <button type="button" data-act="inc" data-id="${i.id}" aria-label="Add one ${esc(i.name)}"><i class="fas fa-plus"></i></button>
          </div>
          <div class="text-end fw-semibold" style="min-width:4.6rem">${money(i.price * i.qty)}</div>
        </div>`,
                  )
                  .join("")
            : '<div class="cart-empty"><i class="fas fa-shopping-basket"></i>Tap an item on the menu<br>to start an order.</div>';

        const t = totals();
        $("t-sub").textContent = money(t.sub / 100);
        $("t-tax").textContent = money(t.tax / 100);
        $("t-total").textContent = money(t.total / 100);
        $("tax-label").textContent = `GST ${TAX_PERCENT}%`;
        $("bill-amount").textContent = items.length
            ? `· ${money(t.total / 100)}`
            : "";
        $("cart-count").textContent = plural(count, "item");
        $("mb-count").textContent = plural(count, "item");
        $("mb-total").textContent = money(t.total / 100);
        $("btn-bill").disabled = !items.length;
        $("btn-clear").disabled = !items.length;
        $("btn-review").disabled = !items.length;
        updateTiles();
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
        const rows = o.items
            .map(
                (i) => `
      <tr><td>${esc(i.name)}<br><small>${i.qty} x ${money(i.price)}</small></td>
          <td class="text-end align-top">${money(i.price * i.qty)}</td></tr>`,
            )
            .join("");
        return `
      <div class="receipt">
        <div class="text-center">
          <strong>${esc(SHOP.name)}</strong><br>${esc(SHOP.address)}<br>${esc(SHOP.phone)}
        </div>
        <hr>
        <div>Bill no: <strong>${esc(o.billNo)}</strong></div>
        <div>${new Date(o.createdAt).toLocaleString("en-IN")}</div>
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

    const STATUS = {
        pending:
            '<span class="chip chip-pending"><i class="fas fa-clock"></i>Waiting to send</span>',
        synced: '<span class="chip chip-synced"><i class="fas fa-check"></i>Sent to server</span>',
        failed: '<span class="chip chip-failed"><i class="fas fa-exclamation-triangle"></i>Rejected by server</span>',
    };

    async function updateReceiptStatus() {
        if (receiptId == null) return;
        const o = await db.orders.get(receiptId);
        $("receipt-status").innerHTML = o ? STATUS[o.status] || "" : "";
    }

    function showReceipt(o) {
        const html = receiptHtml(o);
        receiptId = o.id;
        $("receipt-body").innerHTML = `<div class="paper">${html}</div>`;
        $("print-area").innerHTML = html;
        $("receipt-status").innerHTML = STATUS[o.status] || "";
        bootstrap.Modal.getOrCreateInstance($("receipt-modal")).show();
    }

    async function generateBill() {
        if (!cart.size) return;
        const t = totals();
        const clientId = newId();
        const now = new Date();
        const yymmdd = now.toISOString().slice(2, 10).replace(/-/g, "");
        const order = {
            clientId,
            billNo: `B${yymmdd}-${clientId.slice(0, 4).toUpperCase()}`,
            items: [...cart.values()].map((i) => ({
                id: i.id,
                name: i.name,
                price: i.price,
                qty: i.qty,
            })),
            subtotal: t.sub / 100,
            tax: t.tax / 100,
            total: t.total / 100,
            payment: document.querySelector('input[name="payment"]:checked')
                .value,
            status: "pending", // saved on this device first; sent to Laravel right after
            createdAt: now.getTime(),
        };
        order.id = await db.orders.add(order);

        cart.clear();
        renderCart();
        showReceipt(order);
        await refreshStatus();

        navigator.serviceWorker
            ?.getRegistration()
            .then((reg) => reg && reg.sync && reg.sync.register("sync-orders"))
            .catch(() => {});
        sync();
    }

    /* ---------- sending ---------- */
    async function sync(manual = false) {
        if (syncing) return;
        syncing = true;
        try {
            const sent = await flushOrders();
            const left = await db.orders
                .where("status")
                .equals("pending")
                .count();
            if (sent) toast(`${plural(sent, "bill")} sent to the server.`);
            else if (manual && left)
                toast(
                    "Still offline. Your bills are safe on this device.",
                    "fa-plane",
                    "text-warning",
                );
            else if (manual)
                toast("Nothing to send. All bills are on the server.");
        } finally {
            syncing = false;
            await refreshStatus();
        }
    }

    async function refreshStatus() {
        const online = navigator.onLine;
        $("net-badge").className =
            "pill " + (online ? "pill-online" : "pill-offline");
        $("net-text").textContent = online ? "Online" : "Offline";
        $("offline-banner").classList.toggle("d-none", online);

        const pending = await db.orders
            .where("status")
            .equals("pending")
            .count();
        const p = $("pending-badge");
        p.innerHTML = `<i class="fas fa-clock"></i>${pending} waiting to send`;
        p.classList.toggle("d-none", !pending);

        updateReceiptStatus();
        if ($("bills-modal").classList.contains("show")) renderBills();
    }

    /* ---------- bills list ---------- */
    async function renderBills() {
        const list = await db.orders
            .orderBy("createdAt")
            .reverse()
            .limit(30)
            .toArray();
        $("bills-body").innerHTML = list.length
            ? list
                  .map(
                      (o) => `
        <tr>
          <td class="ps-4 fw-semibold">${esc(o.billNo)}</td>
          <td class="text-nowrap">${new Date(o.createdAt).toLocaleString("en-IN")}</td>
          <td class="text-end fw-semibold">${money(o.total)}</td>
          <td>${STATUS[o.status] || ""}</td>
          <td class="text-end pe-3"><button class="btn btn-sm btn-outline-primary rounded-pill" data-reprint="${o.id}"><i class="fas fa-print me-1"></i>Reprint</button></td>
        </tr>`,
                  )
                  .join("")
            : '<tr><td colspan="5" class="text-center text-muted py-5"><i class="fas fa-receipt d-block fs-3 mb-2"></i>No bills yet.</td></tr>';
    }

    /* ---------- wiring ---------- */
    $("product-grid").addEventListener("click", (e) => {
        const btn = e.target.closest(".product-btn");
        if (!btn) return;
        const p = products.find((x) => x.id === Number(btn.dataset.id));
        if (!p) return;
        const line = cart.get(p.id);
        if (line) line.qty++;
        else cart.set(p.id, { id: p.id, name: p.name, price: p.price, qty: 1 });
        renderCart();
    });

    $("cart-list").addEventListener("click", (e) => {
        const b = e.target.closest("[data-act]");
        if (b) change(Number(b.dataset.id), b.dataset.act === "inc" ? 1 : -1);
    });

    $("search").addEventListener("input", renderProducts);
    $("btn-bill").addEventListener("click", generateBill);
    $("btn-clear").addEventListener("click", () => {
        cart.clear();
        renderCart();
    });
    $("btn-sync").addEventListener("click", () => sync(true));
    $("btn-print").addEventListener("click", () => window.print());
    $("btn-review").addEventListener("click", () =>
        $("cart-card").scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    $("btn-bills").addEventListener("click", async () => {
        await renderBills();
        bootstrap.Modal.getOrCreateInstance($("bills-modal")).show();
    });
    $("bills-body").addEventListener("click", async (e) => {
        const b = e.target.closest("[data-reprint]");
        if (!b) return;
        const order = await db.orders.get(Number(b.dataset.reprint));
        if (!order) return;
        bootstrap.Modal.getOrCreateInstance($("bills-modal")).hide();
        showReceipt(order);
    });

    window.addEventListener("online", () => {
        refreshStatus();
        sync();
    });
    window.addEventListener("offline", refreshStatus);
    setInterval(() => {
        if (navigator.onLine) sync();
    }, 20000); // also retry while the page stays open

    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
        navigator.serviceWorker.addEventListener("message", refreshStatus);
    }

    renderCart();
    refreshStatus();
    loadProducts().then(() => sync());
})();
