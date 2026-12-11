# Shop POS API (Node.js + Express + MongoDB)

REST API for the Shop POS web app: products, sellers, receipts (stored per seller), sales data and settings.
It only needs a MongoDB connection string – no database setup.

## Run

```bash
npm install
cp .env.example .env        # then put YOUR MongoDB connection string in MONGODB_URI
npm run dev                 # or: npm start      → http://localhost:5000/api
npm run seed                # optional: demo products, default settings, 2 sample sellers
```

`.env`
| Variable | Meaning |
|---|---|
| `MONGODB_URI` | your MongoDB connection string (local or Atlas) |
| `PORT` | default 5000 |
| `CORS_ORIGIN` | your web app URL, e.g. `http://localhost:5173` (comma separated, or `*`) |
| `API_KEY` | optional. If set, send header `x-api-key: <value>` on every `/api` call (except `/api/health`) |
| `TIMEZONE` | default `Asia/Kolkata` – used for "today / week / month / year" |

Errors always look like `{ "error": { "message": "...", "details": [...] } }`.
Lists look like `{ "count": n, "data": [...] }`, single items `{ "data": {...} }`.

## Endpoints

### Auth (mobile number + password)

| Method | URL                | Notes                                                                                                                      |
| ------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/auth/signup` | `{ name, mobile, password, role: "seller"\|"admin", code? }` – mobile is 10 digits (+91 / 0 prefix and spaces are ignored) |
| POST   | `/api/auth/login`  | `{ mobile, password }`                                                                                                     |
| GET    | `/api/auth/me`     |                                                                                                                            |

Deleting a seller (`DELETE /api/sellers/:id`) also deletes their login, so they cannot log in again (existing tokens stop working too). Sellers can add products and categories; editing/deleting them is admin-only.
Upgrading from the email version: accounts created with email have no mobile number and can't log in – sign up again.

### Products

| Method      | URL                        | Notes                                                              |
| ----------- | -------------------------- | ------------------------------------------------------------------ |
| GET         | `/api/products`            | all products. Optional `?search=lotion&category=Baby Care`         |
| GET         | `/api/products/categories` | Cosmetics, Baby Care, Skin Care, Hair Care, Personal Care          |
| GET         | `/api/products/:id`        |                                                                    |
| POST        | `/api/products`            | `{ "name": "Baby Lotion", "category": "Baby Care", "price": 215 }` |
| PUT / PATCH | `/api/products/:id`        | any of name, category, price                                       |
| DELETE      | `/api/products/:id`        | old receipts keep their own copy of the name/price                 |

### Sellers

| Method      | URL                         | Notes                                                         |
| ----------- | --------------------------- | ------------------------------------------------------------- |
| GET         | `/api/sellers`              |                                                               |
| POST        | `/api/sellers`              | `{ "name": "Priya" }` (names are unique, any letter case)     |
| PUT / PATCH | `/api/sellers/:id`          | rename – old receipts are renamed too                         |
| DELETE      | `/api/sellers/:id`          | receipts are kept                                             |
| GET         | `/api/sellers/:id/receipts` | every receipt of that seller; same filters as `/api/receipts` |

### Receipts (call POST on “Complete & Print”)

| Method | URL                 | Notes                                                                                                       |
| ------ | ------------------- | ----------------------------------------------------------------------------------------------------------- |
| POST   | `/api/receipts`     | see body below – totals + receipt number are made by the server                                             |
| GET    | `/api/receipts`     | `?sellerId=<id or none>&period=today\|week\|month\|year\|all&from=2026-12-01&to=2026-12-08&page=1&limit=50` |
| GET    | `/api/receipts/:id` |                                                                                                             |
| DELETE | `/api/receipts/:id` |                                                                                                             |

```json
POST /api/receipts
{
  "sellerName": "Priya",                       // or "sellerId": "<id>"  (optional; a new name creates the seller)
  "items": [
    { "productId": "<id>", "qty": 2, "price": 250 },   // price optional → product price; send it when the seller edited the price
    { "name": "Custom item", "price": 50, "qty": 1 }   // custom item, not in the product list
  ],
  "date": "2026-12-08T10:00:00Z",              // optional, default now
  "paperWidth": 58                              // optional, default from settings
}
```

### Sales data (dashboard)

| Method | URL                                    | Returns                                  |
| ------ | -------------------------------------- | ---------------------------------------- |
| GET    | `/api/sales?period=week&sellerId=<id>` | totals, bySeller, byDay and the receipts |
| GET    | `/api/sales/summary?period=month`      | same without the receipt list            |

Filters: `period=today|week|month|year|all` (today = 1 day, week = last 7 days, month = last 30, year = last 365),
or `from` / `to` dates; `sellerId=<id>` or `sellerId=none` (bills without a seller).

### Settings

| Method      | URL             | Notes                                                              |
| ----------- | --------------- | ------------------------------------------------------------------ |
| GET         | `/api/settings` | shopName, address, phone, thankYouMessage, receiptWidth (58 or 80) |
| PUT / PATCH | `/api/settings` | send only the fields to change                                     |

## Quick test (curl)

```bash
curl localhost:5000/api/health
curl -X POST localhost:5000/api/products -H "Content-Type: application/json" -d '{"name":"Face Wash","category":"Skin Care","price":185}'
curl -X POST localhost:5000/api/receipts  -H "Content-Type: application/json" -d '{"sellerName":"Priya","items":[{"name":"Face Wash","price":185,"qty":2}]}'
curl "localhost:5000/api/sales/summary?period=today"
```

## Tests

`npm test` runs an end-to-end suite. By default it starts a temporary in-memory MongoDB (downloaded on first run).
To use your own database instead (use a throw-away database name – the suite **drops it**):

```bash
TEST_MONGO_URI="mongodb://127.0.0.1:27017/pos_test" npm test
```
