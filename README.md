# Printing Shop POS Frontend

React + Vite + TypeScript frontend for a local LAN Printing Shop POS backed by Django REST Framework.

## Setup

```bash
npm install
copy .env.example .env
npm run dev
```

For local Vite development, keep the backend base URL relative so the built-in proxy avoids browser CORS:

```bash
VITE_API_BASE_URL=/api
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8000`.

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Implemented Modules

- JWT login, refresh, logout, session restore, PIN verification, and role guards.
- Protected SaaS dashboard layout with sidebar, top bar, responsive navigation, route transitions, and toasts.
- Dashboard analytics using the backend analytics endpoints.
- Cashier POS flow: service/category fetch, dynamic options, price calculation, draft sale, cart items, split payment, completion, receipt preview, PDF link, and reprint logging.
- Sales history with filters, detail drawer, receipt preview, void/refund requests.
- Services, inventory, customers, approvals, reports, activity logs, store settings, backups, users, and payments pages.

## Backend Notes

The frontend expects the DRF API response formats used by the reference backend:

- Wrapped responses: `{ "success": true, "message": "...", "data": ... }`
- Paginated list responses: `{ "count": 0, "next": null, "previous": null, "results": [] }`

Routes are relative to `VITE_API_BASE_URL`.
