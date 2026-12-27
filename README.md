# Twiggy Genie
### AI-Powered Food Ordering Through Model Context Protocol (MCP)

Twiggy Genie is an MCP-powered food ordering platform that enables compatible AI assistants to interact with restaurant discovery, menu browsing, cart management, and order processing through a standardized set of tools.

The project combines a web-based food ordering application with a remote MCP server, providing a structured interface for AI-assisted food ordering while enforcing user preferences and order confirmation safeguards.

## Overview

Traditional food ordering applications require users to navigate multiple screens to discover restaurants, browse menus, manage carts, and place orders.

Twiggy Genie exposes these capabilities through an MCP server, allowing compatible AI clients to access food ordering functionality through structured tool calls.

The platform focuses on three key areas:

- **Accessibility:** Exposes food ordering operations through standardized MCP tools.
- **Personalization:** Applies dietary preferences, allergen restrictions, location, and budget.
- **Safety:** Enforces validation, order previews, and explicit confirmation before purchases.

## Key Features

### Restaurant Discovery
- Search restaurants by city and cuisine.
- Filter by ratings and price.
- Estimate delivery time using preparation time and distance.
- Exclude restaurants that are closed.

### Menu and Dietary Management
- Browse restaurant menus.
- Support vegetarian, Jain, eggetarian, and non-vegetarian preferences.
- Filter dishes according to declared allergens.
- Provide dish-level information, including price, ratings, spice level, and preparation time.

### Cart and Order Management
- Add dishes and update quantities.
- View cart contents and calculate totals.
- Preview orders before placement.
- Require explicit confirmation before placing orders.
- Require additional confirmation for orders exceeding ₹2,000.
- Track order status.
- Cancel orders when their current status permits cancellation.

## MCP Server

Twiggy Genie provides a remote MCP server using Streamable HTTP transport.

**Endpoint:** `/mcp`

The server exposes eight tools:

| Tool | Functionality |
|---|---|
| `search_restaurants` | Search restaurants using user preferences and filters. |
| `get_menu` | Retrieve available dishes for a restaurant. |
| `add_to_cart` | Add dishes to the user's cart. |
| `view_cart` | Retrieve the current cart and its contents. |
| `preview_order` | Generate an order preview and confirmation reference. |
| `place_order` | Place an order after required confirmation. |
| `track_order` | Retrieve the current order status. |
| `cancel_order` | Cancel an eligible order. |

### Authentication

The MCP server uses bearer-token authentication to identify users and scope their operations.

Each user's profile, cart, and orders are associated with their authenticated account.

## Safety and Validation

Food ordering involves important user preferences and financial decisions. Twiggy Genie incorporates safeguards at the application and service layers.

- **Dietary enforcement:** Prevents dishes that violate the user's dietary preference from being offered.
- **Allergen filtering:** Excludes dishes containing declared allergens.
- **Untrusted data handling:** Treats restaurant-provided descriptions as untrusted input.
- **Order confirmation:** Requires a valid, unexpired order preview and explicit user confirmation.
- **High-value approval:** Requires additional confirmation for orders above ₹2,000.
- **Cart consistency:** Invalidates outdated previews when cart contents change.
- **Restaurant availability:** Prevents orders from closed restaurants.
- **User isolation:** Keeps carts and orders scoped to authenticated users.

## Technology Stack

| Technology | Usage |
|---|---|
| Next.js | Web application and API routes |
| TypeScript | Application development |
| Node.js | Server runtime |
| Prisma ORM | Database access and management |
| SQLite | Local development database |
| MCP SDK | Model Context Protocol implementation |
| Zod | Input validation and schema definitions |

## System Architecture

```text
             AI Assistant / MCP Client
                       |
                       | Streamable HTTP
                       |
                 MCP Server
                    /mcp
                       |
              Authentication Layer
                       |
                Tool Handlers
                       |
        +--------------+--------------+
        |              |              |
    Restaurant       Cart          Orders
     Services       Services       Services
        |              |              |
        +--------------+--------------+
                       |
                  Prisma ORM
                       |
                    SQLite
```

The MCP server authenticates incoming requests, validates tool arguments, and delegates operations to the corresponding application services.

## Dataset

The project includes a seeded dataset with:

- 120 restaurants
- 3,000 dishes
- 6 cities
- Restaurant ratings and cuisines
- Dish prices and preparation times
- Dietary classifications
- Jain-friendly classifications
- Dish-level allergen information

## Order Lifecycle

The application includes a deterministic order lifecycle simulator.

```text
PLACED
   |
   v
ACCEPTED
   |
   v
PREPARING
   |
   v
OUT_FOR_DELIVERY
   |
   v
DELIVERED
```

Order status is updated according to elapsed time. Cancellation is permitted only during eligible stages of the lifecycle.

## Local Installation

### Prerequisites

- Node.js
- npm

### 1. Clone the repository

```bash
git clone https://github.com/manasvi-sahare/twiggy-genie.git
cd twiggy-genie
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="your-secure-secret-of-at-least-32-characters"
```

Use the database URL appropriate to your Prisma configuration.

### 4. Initialize the database

```bash
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Start the application

```bash
npm run dev
```

The application will be available at:

`http://localhost:3000`

## Build and Verification

Generate the Prisma Client and create an optimized production build:

```bash
npm run build
```

The eight MCP tools were individually tested using MCP Inspector, including restaurant discovery, menu retrieval, cart operations, order preview, placement, tracking, and cancellation.

## Future Scope

- Conversational AI ordering with streaming responses.
- Integration with persistent production databases.
- Real-time restaurant availability and delivery tracking.
- Payment gateway integration.
- Integration with restaurant and delivery service providers.

## Author

**Manasvi Sahare**

Developed as a project exploring AI-assisted commerce, food ordering workflows, and Model Context Protocol integrations.

## License

No license has been specified for this repository.
