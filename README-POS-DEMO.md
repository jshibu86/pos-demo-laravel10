# Offline POS demo (Laravel 10 + Bootstrap 5)

Create an order, make the bill, print it. It keeps working with no internet and sends the bills to Laravel when the connection comes back.

## Set up (once)

1. Make a fresh Laravel 10 project:
   `composer create-project laravel/laravel:^10.0 pos-demo`
   then `cd pos-demo`
2. Copy everything from this zip into that project. Say yes to overwrite when asked
   (it replaces `routes/web.php`, `routes/api.php` and `database/seeders/DatabaseSeeder.php`).
3. Database (SQLite is the quickest). In `.env` set `DB_CONNECTION=sqlite` and delete the lines
   `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`. Then create the empty file:
   - Windows cmd: `type nul > database\database.sqlite`
   - PowerShell: `New-Item database/database.sqlite`
   - Mac/Linux: `touch database/database.sqlite`

   (MySQL works too: create a database and fill in the usual `DB_*` values.)
4. `php artisan migrate --seed`
5. `php artisan serve`
6. Open **http://127.0.0.1:8000** (or localhost). Do not use the PC's LAN address:
   a service worker only runs on localhost or HTTPS.

Optional: set `'timezone' => 'Asia/Kolkata'` in `config/app.php` so the Server orders page shows Indian time.

## Demo script (about 2 minutes)

1. Open the POS once while online, then reload it once. This saves the app and the menu on the device.
2. Open **Server orders** in a second tab. It refreshes every 5 seconds.
3. Go offline: DevTools (F12) > Network > **Offline**, or unplug the cable / turn off Wi-Fi.
4. Reload the POS. It still opens, and the badge says **Offline**.
5. Tap items, **Generate bill**, **Print bill**. Make two or three bills.
   The badge shows "3 waiting to send". **Bills** lists them, and **Reprint** works offline.
6. Go back online. The badge turns **Online**, the bills change to **Sent**,
   and they appear on the Server orders tab within a few seconds.

## How it works

| File | Job |
|---|---|
| `resources/views/pos.blade.php` | The POS screen (Bootstrap 5, responsive) and the print layout |
| `public/js/pos.js` | Menu, order, bill, print, bills list |
| `public/js/outbox.js` | Local database (Dexie / IndexedDB) and the code that sends pending bills. Shared by the page and the service worker |
| `public/sw.js` | Keeps the app opening offline; sends bills in the background (Chrome/Edge) |
| `app/Http/Controllers/PosController.php` | `GET /api/products`, `POST /api/orders`, and the Server orders page |
| `routes/api.php` | The two API routes. Stateless, so there is no CSRF token to expire while a bill waits |

- Every bill is saved on the device first, with its own unique id, then sent.
  If the same bill is sent twice, Laravel ignores the second copy.
- The totals use whole paise on both the screen and the server, so the printed bill always equals the saved bill.
- GST is 5%. To change it, change `TAX_PERCENT` in both `public/js/pos.js` and `PosController.php`.
- The bill prints at 72 mm wide for a thermal printer. Choose the printer in the browser's print window.

## Left out on purpose

Login, stock, discounts, users, reports, editing or cancelling bills.
