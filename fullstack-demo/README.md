# Event-booking-platfrom

Event-booking-platfrom is a local Parikshak fixture with a public event catalog and a vendor dashboard. The React frontend lives in `frontend/` and the Express and SQLite backend lives in `backend/`. Ticket prices are displayed in rupees and bookings are simulated.

## Run locally

Use Node.js 22.13 or later. Install dependencies from `fullstack-demo/` in PowerShell:

```powershell
pnpm.cmd install
```

Start the backend in one terminal and Vite in another. Both examples start from `fullstack-demo/`.

```powershell
cd backend
pnpm.cmd start
```

```powershell
cd frontend
pnpm.cmd run dev
```

Open [Event-booking-platfrom](http://127.0.0.1:5173). Vite proxies `/api` to the backend at [port 3000](http://127.0.0.1:3000/api). If you change the backend port, set the same `PORT` value in both terminals before starting. For one-process serving, run `npm.cmd ci`, `npm.cmd run build`, and `npm.cmd start` from `fullstack-demo/`, then open port 3000.

### Local fixture accounts

| Role | Email | Password |
| --- | --- | --- |
| Customer | `alice@fakefail.com` | `1234abc` |
| Vendor | `studio@weekender.test` | `demo-vendor-2026` |
| Second vendor | `collective@weekender.test` | `demo-vendor-2026` |

These are seeded credentials for local QA. Public registration creates customer accounts. The default `weekender.sqlite` file lives in the demo directory. Use `$env:DEMO_DB = ':memory:'` before starting to reset the fixture each time.

### Vendor publishing

Sign in as a vendor and open **Vendor dashboard**. Create a draft with a future start time in IST, a venue, price, and capacity. Publish it, then open **Discover** or sign in as Alice in a separate browser profile to book it. The vendor dashboard shows confirmed ticket counts, which change after booking or cancellation.

The API requires a vendor session for `GET /api/vendor/events`, `POST /api/vendor/events`, and `POST /api/vendor/events/:id/publish`. Publishing requires event ownership. Drafts are excluded from the public catalog and booking workflow.

## Agent scenarios

- From a fresh signed-out browser, click the button named **FEATURED EVENT**, verify the **Afterdark Sessions** dialog, and check that **Sign in to book** is visible. The featured button's accessible name stays stable while its description identifies the current event.
- Run `npm test` in `fullstack-demo/` for repeatable booking checks against an in-memory database.
- Filter the catalog, open event details, sign in, and book tickets. Refresh to see the same bookings in **My tickets**.
- Book all four tickets to **Clay & Coffee**, see it sell out, then cancel and confirm availability returns.
- Register a second account and verify that **My tickets** only shows that account's bookings.
- The API allows eight login and registration attempts combined per IP per minute, and 180 general API requests per IP per minute. Rejected requests return HTTP 429 and a `Retry-After` header. Limits are kept in memory per server process for this demo.
- For an optional regression, set `DEMO_FAULT=last-ticket` to reject a booking that exactly matches remaining inventory, or `DEMO_FAULT=hidden-feedback` to hide booking confirmation. In PowerShell set the value with `$env:DEMO_FAULT = 'hidden-feedback'` before starting. To return to baseline, unset it with `Remove-Item Env:DEMO_FAULT` and restart.

The API uses server-side sessions, scrypt password hashing, and HttpOnly SameSite cookies. For HTTPS demo hosting, set `DEMO_SECURE_COOKIE=1`. Main API routes are `GET /api/events`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, and `GET`, `POST`, or `DELETE` under `/api/bookings`.

## Design references

Event discovery draws on the search, category browsing, and featured events on [Eventbrite](https://www.eventbrite.com/) and [Luma](https://luma.com/discover). Catalog photographs are from Unsplash. [Concert](https://unsplash.com/photos/8xNAkPut8b4) · [Ceramics](https://unsplash.com/photos/ObocATAlfE8) · [Dinner](https://images.unsplash.com/photo-1511795409834-ef04bbd61622) · [Wellness](https://images.unsplash.com/photo-1544367567-0f2fcb009e0b)

The vendor dashboard draws on the separation between registration and host management in [Luma event creation](https://help.luma.com/p/creating-an-event).
