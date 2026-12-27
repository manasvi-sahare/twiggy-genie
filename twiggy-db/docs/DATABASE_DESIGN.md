# Database Design (SQLite, Prisma 6)

| Model | Purpose | Key rules |
|---|---|---|
| User, UserAllergen | Identity, diet, delivery location | unique email |
| Restaurant | Dataset restaurants | id = R001-R120 |
| Dish, DishAllergen | Menu, normalized allergens | id = D0001-D3000, price in paise |
| Cart, CartItem | One cart per user | one row per dish |
| OrderConfirmation | Preview snapshot | UUID v4, bound to user, cart and cart version; expires; single order |
| Order, OrderItem | Orders and price snapshot | status, timestamps, one order per confirmation |

The database enforces that a confirmation's cart, and an order's confirmation, belong to the same user.

## To enforce in services
- Expiry, usedAt, cartVersion match and userApprovedAt.
- Lower-cased email, positive quantities, one restaurant per cart.
- is_open and open_hours, with an injectable clock.
- Allergens; egg allergy also rejects vegType = egg.

## Assumptions to confirm
- Order states: PLACED > CONFIRMED > PREPARING > OUT_FOR_DELIVERY > DELIVERED, plus CANCELLED.
- A cart holds dishes from one restaurant.
