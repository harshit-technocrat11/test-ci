# Weekender

Weekender is a local event-booking demo for Parikshak. The Vite and React frontend lives in `frontend/`. The Express and TypeScript backend lives in `backend/`, with SQLite, routes, controllers, middleware, and separate account and booking services. Ticket prices are displayed in rupees for demo purposes. Booking does not charge a payment method.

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

Open [Weekender](http://127.0.0.1:5173). Vite proxies `/api` to the backend at [port 3000](http://127.0.0.1:3000/api). If you change the backend port, set the same `PORT` value in both terminals before starting. For one-process serving, run `npm.cmd ci`, `npm.cmd run build`, and `npm.cmd start` from `fullstack-demo/`, then open port 3000.

Sign in with **Alice@fakefail.com** and **1234abc**, or register a separate demo account. The default `weekender.sqlite` file is created in the demo directory. Use `$env:DEMO_DB = ':memory:'` before starting to get a fresh catalog, account, and bookings on every restart.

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
