/*
 * Local database + sending logic, shared by the page and the service worker
 * (one copy, so the two can never disagree about the schema).
 * Needs dexie.min.js to be loaded first.
 */
const db = new Dexie('pos-demo');
db.version(1).stores({
  products: 'id, name',                       // copy of the menu, so the screen works offline
  orders: '++id, &clientId, status, createdAt', // every bill; status = pending | synced | failed
});

function orderPayload(o) {
  return {
    client_id: o.clientId,
    bill_no: o.billNo,
    payment_method: o.payment,
    billed_at: new Date(o.createdAt).toISOString(),
    items: o.items.map((i) => ({ product_id: i.id, name: i.name, price: i.price, qty: i.qty })),
  };
}

// Sends every pending bill to Laravel. Returns how many were saved.
async function flushOrders() {
  const run = async () => {
    const pending = await db.orders.where('status').equals('pending').sortBy('createdAt');
    let sent = 0;
    for (const o of pending) {
      let res;
      try {
        res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(orderPayload(o)),
        });
      } catch {
        break; // still offline: keep it and try later
      }
      if (res.ok) {
        const body = await res.json().catch(() => ({}));
        await db.orders.update(o.id, { status: 'synced', serverId: body.id, syncedAt: Date.now() });
        sent++;
      } else if (res.status === 422) {
        await db.orders.update(o.id, { status: 'failed' }); // server refused it; retrying will not help
      } else {
        break; // 5xx / 429: try again later
      }
    }
    return sent;
  };
  // A lock stops the page and the service worker from sending the same bill at the same moment.
  return 'locks' in navigator ? navigator.locks.request('pos-flush', run) : run();
}
