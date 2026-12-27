# Twiggy Commerce API

JSON in and out. All routes except signup, login and eval/token need `Authorization: Bearer <token>`.

| Method and path | Body / query |
|---|---|
| POST /api/auth/signup | email, password (8+), diet, city; optional allergens, budget, address, latitude + longitude |
| POST /api/auth/login | email, password |
| POST /api/eval/token | diet, allergens, city, budget |
| GET /api/me | |
| GET /api/restaurants | city, cuisine, vegOnly, maxPrice, minRating, maxEta |
| GET /api/restaurants/:id/menu | |
| GET /api/cart | |
| POST /api/cart | dishId, quantity (adds) |
| PATCH /api/cart/items/:dishId | quantity |
| DELETE /api/cart/items/:dishId | |
| POST /api/orders/preview | |
| POST /api/orders | confirmationId, confirm: true, confirmHighValue (above ₹2,000) |
| GET /api/orders/:id | |
| POST /api/orders/:id/cancel | |

Money is in rupees in the API and paise in the database. Errors: `{ "error": "..." }`.

## Rules and assumptions
- Menu and search show only dishes safe for the user's diet and allergens. Descriptions are never returned.
- Search lists open restaurants only. A closed restaurant's menu is viewable (`isOpenNow: false`) but cannot be ordered.
- One restaurant per cart, in the user's city. No fees or taxes.
- Budget is a hard limit on the order total.
- ETA: prep minutes + straight-line distance at 25 km/h.
- Simulator: PLACED (0-2 min), ACCEPTED (2-5), PREPARING, OUT_FOR_DELIVERY, DELIVERED at ETA. Cancel only while PLACED or ACCEPTED.
- `FIXED_CLOCK` (ISO time) pins the server clock for evaluation.
- `confirm` flags are sent by the client; they do not prove a human approved.
- /api/eval/token is open. Restrict it before any public deployment.
