# Monvera — Small Business Enterprise Management System

An editorial-inspired full-stack **MERN** (MongoDB, Express.js, React, Node.js) business management platform for small business owners to manage products, orders, customer records, and revenue performance.

## Core Modules

1. **Dashboard** (`/`) — Live business statistics (`Total Revenue`, `Total Orders`, `Total Products`, `Total Customers`), interactive Daily / Weekly / Monthly revenue performance chart, recent orders ledger, low-stock alerts, and top-selling products ranked by units sold.
2. **Products** (`/products`) — Visual Catalog & Table views, image file upload, search, category filtering, price/name/date sorting, low-stock highlights, pagination, and order-history archival protection.
3. **Orders** (`/orders`) — Order ledger with status tabs (`Pending`, `Processing`, `Completed`, `Cancelled`), search & date range filters, multi-line order creation/editing, historical product price snapshots, and atomic inventory synchronization.
4. **Customers** (`/customers`) — Customer directory with search, duplicate-email protection, and a Customer Profile Dossier displaying dynamically calculated order counts, lifetime purchase totals, and full order history.

## Project Structure

```
├── backend/
│   ├── config/db.ts                  # MongoDB connection & transaction detection
│   ├── controllers/                  # RESTful route controllers
│   ├── middleware/                   # Validation & centralized error handling
│   ├── models/                       # Mongoose schemas, sessions & mutation recovery
│   ├── routes/                       # Express API routers
│   ├── services/                     # Business logic, inventory rules & seed service
│   ├── app.ts                        # Express API application & Multer upload setup
│   └── server.ts                     # Standalone backend entry point
├── frontend/
│   └── src/
│       ├── components/               # Reusable UI, Navigation, Header, Modals, Forms
│       ├── hooks/                    # Toast notifications & debounce hooks
│       ├── layouts/                  # Main editorial shell layout
│       ├── pages/                    # Dashboard, Products, Orders, Customers
│       ├── services/                 # Axios API client
│       ├── styles/                   # Tailwind v4 & CSS brand tokens
│       ├── types/                    # TypeScript interfaces
│       ├── utils/                    # Currency & date formatters
│       ├── App.tsx
│       └── main.tsx
├── server.ts                         # Unified Express + Vite server (port 3000)
├── index.html
└── package.json
```

## Local Setup & Running

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env`, generate a unique persistent `AUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`, and keep the secret stable across restarts. The application uses your local MongoDB server; MongoDB Compass is a client for viewing that same database:
   ```env
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/monvera
   AUTH_SECRET=<unique random value of at least 32 bytes>
   SEED_INITIAL_DATA=false
   ```
   Ensure your local MongoDB server is running before starting the application. MongoDB Compass connects to that same server using `mongodb://localhost:27017`. If `MONGODB_URI` is omitted or points outside localhost, the backend uses `mongodb://localhost:27017/monvera`. `SEED_INITIAL_DATA` defaults to false. The server requires `AUTH_SECRET` at startup. Existing users are preserved; if the `users` collection is empty, set `INITIAL_PROPRIETOR_NAME`, `INITIAL_PROPRIETOR_EMAIL`, and a strong `INITIAL_PROPRIETOR_PASSWORD` for one-time setup, then remove those bootstrap values.

3. **Run in development mode**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

4. **Build and run in production**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## REST API Endpoints

Public self-signup creates a non-admin `User` account with access to the customer portal: available products, cart/order requests, own order history/status, and the user's own profile. Portal order requests are stored in the `orders` collection and use the same inventory synchronization as staff-created orders. Users cannot read CRM customer records or other users' orders. `Staff` access is proprietor-assigned for Products & Inventory, Customers, and Orders; creating/editing order contents also requires Products & Inventory and Customers permissions. Dashboard reports, team management, and staff-account registration are proprietor-only. Business data uses the local MongoDB collections (`products`, `customers`, and `orders`); authenticated sessions are persisted in `auth_sessions` and invalidated by logout. On standalone MongoDB, order create/update/delete uses a persistent pre-image journal (`order_mutation_journal`) and shared inventory mutation lock (`inventory_mutation_locks`) so interrupted writes can be rolled back on startup while product stock changes are serialized with orders. A replica set, when available, uses MongoDB transactions instead.

- **Authentication**: `POST /api/auth/signup` (public User only), `POST /api/auth/login`, `POST /api/auth/register` (Proprietor only), `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/staff` and `PATCH /api/auth/staff/:id/permissions` (Proprietor only)
- **Customer portal**: `GET /api/portal/catalog`, `GET|PUT /api/portal/profile`, `GET /api/portal/orders`, `GET /api/portal/orders/:id`, `POST /api/portal/orders` (authenticated User; own profile/orders only)
- **Products**: `GET /api/products`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`
- **Customers**: `GET /api/customers`, `GET /api/customers/:id`, `POST /api/customers`, `PUT /api/customers/:id`, `DELETE /api/customers/:id`
- **Orders**: `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PUT /api/orders/:id`, `DELETE /api/orders/:id`
- **Dashboard**: `GET /api/dashboard/stats`, `GET /api/dashboard/sales?period=daily|weekly|monthly`, `GET /api/dashboard/recent-orders`, `GET /api/dashboard/top-products`
- **Upload**: `POST /api/upload`
