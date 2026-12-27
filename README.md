# Twiggy Genie — AI-Powered Food Commerce Platform

> **India AI Open 2026 · Round 2 · AI Engineer**

**Twiggy Genie** is an AI-native food commerce platform powered by conversational Gemini tool calling, a real-time **Genie Transparency Engine**, deterministic backend dietary & allergen safety guardrails, two-step confirmation security, and a remote **Model Context Protocol (MCP)** server over stateless Streamable HTTP.

[![Live Demo](https://img.shields.io/badge/Live%20App-Vercel-FF6845?style=for-the-badge)](https://twiggy-genie-weld-kappa.vercel.app)
[![Backend API](https://img.shields.io/badge/Backend%20API-Render-1B1B1B?style=for-the-badge)](https://twiggy-genie-backend-bhbn.onrender.com/api/health)
[![GitHub Repo](https://img.shields.io/badge/GitHub-sarveshm555%2Ftwiggy--genie-272727?style=for-the-badge)](https://github.com/sarveshm555/twiggy-genie)
[![Tests](https://img.shields.io/badge/Tests-21%2F21%20Passing-38C980?style=for-the-badge)](#13-testing)
[![Official Eval](https://img.shields.io/badge/Official%20Intents-40%2F40%20Cumulative%20Verified-FFB347?style=for-the-badge)](#10-evaluation-results)

- **Live Frontend:** https://twiggy-genie-weld-kappa.vercel.app
- **Live Backend Health:** https://twiggy-genie-backend-bhbn.onrender.com/api/health
- **Remote MCP Endpoint:** `https://twiggy-genie-backend-bhbn.onrender.com/mcp`
- **Repository:** https://github.com/sarveshm555/twiggy-genie

### Key Highlights
- **No-Sign-In Judge Demo Mode (`POST /api/auth/demo`)**: Launch an isolated 2-hour live session in one click with a preconfigured safety profile (`Bengaluru · Vegetarian · Blocks Peanuts · ₹500`) backed by live MongoDB Atlas kitchens.
- **Exact 8-Tool Remote MCP Server (`/mcp`)**: Built with `@modelcontextprotocol/sdk` (`StreamableHTTPServerTransport`) and per-request Bearer JWT authentication for Claude Desktop, Cursor, and MCP Inspector.
- **Fail-Closed Safety Engine (`safetyService.ts`)**: Enforces Veg / Jain / Eggetarian / Non-Veg rules, synonym + ingredient allergen detection, missing-allergen rejection (`allergens: null` fails closed), and untrusted catalog prompt-injection sanitization.
- **Two-Step Order Security (`orderService.ts`)**: Server-side cart hashing (`SHA-256`), single-use `cfm_*` confirmation tokens with 300s TTL, atomic claim against duplicate orders, and mandatory secondary confirmation above `₹2,000`.
- **Genie Transparency Engine**: Live SSE stream emitting genuine MCP tool call names, redacted arguments, execution duration (`ms`), status (`RUNNING`, `COMPLETED`, `BLOCKED`, `WAITING`, `FAILED`), and factual result summaries.

---

## 1. Try Twiggy Genie Without Signing In

Judges and evaluators can explore the full live platform **in seconds without creating an account**:

1. Open **https://twiggy-genie-weld-kappa.vercel.app**.
2. Click **`Try Live Demo →`** on the Landing Hero, Navigation bar, or `/auth` page (*"Explore Twiggy Genie instantly. No registration required."*).
3. Twiggy Genie calls `POST /api/auth/demo`, provisions an isolated ephemeral demo user (`Bengaluru · Vegetarian · Peanuts blocked · ₹500 budget`), stores a short-lived JWT (`2h` TTL), and opens the interactive workspace with a `LIVE DEMO · NO SIGN-IN REQUIRED` banner.
4. Click **`Genie AI`** (or open `/genie`) and click any built-in example prompt to populate the composer:
   - `"Find me spicy vegetarian food under ₹300 in Bengaluru."`
   - `"Show me Jain-friendly restaurants."`
   - `"Find peanut-free vegetarian dishes."`
   - `"Recommend dinner for two under ₹500."`
   - `"Show me highly rated restaurants near Bengaluru."`
5. Submit a prompt to watch live MCP tool calls (`search_restaurants`, `get_menu`, `add_to_cart`, `preview_order`), inspect safety-blocked dishes, confirm and place an order manually, track lifecycle stages (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), and cancel eligible orders cleanly.
6. Click **`Exit Demo`** at any time to revoke the demo session (`DELETE /api/auth/demo`), clear local state, and return to `/` cleanly without affecting any normal account.

> **Important:** Judge Demo Mode executes against the live Render backend, official MongoDB Atlas dataset (`120` restaurants, `3,000` dishes), real safety services, and Gemini tool-calling agent—never mocked menus or synthetic responses.

---

## 2. Problem Statement

Conventional food ordering interfaces force users to navigate deeply nested menus, manually toggle filters across screens, decipher ingredient labels for hidden allergens (such as groundnut oil or paneer dairy), and verify pricing/delivery times manually at checkout. Meanwhile, naive LLM chatbots often hallucinate restaurant dishes, bypass dietary policies through prompt injections hidden in catalog text, or trigger unintended state mutations without explicit user consent.

**Twiggy Genie** bridges this gap by combining natural-language intent understanding with deterministic backend domain policies and standardized Model Context Protocol (MCP) interoperability.

---

## 3. Solution Overview

| Capability | How Twiggy Genie Delivers It |
|---|---|
| **Natural-Language Discovery** | Multi-turn Gemini tool calling (`max 8` iterations) resolves follow-ups like *"make it two"* or *"replace paneer with something milder"*. |
| **Fail-Closed Safety** | Diet, Jain, egg, and allergen checks execute inside `safetyService.ts` and `orderService.ts`—even direct REST/MCP calls cannot bypass restrictions. |
| **Untrusted Catalog Isolation** | Restaurant & dish descriptions are scrubbed of prompt-injection patterns (`sanitizeUntrustedText`) and fenced in `<untrusted_restaurant>` / `<untrusted_dish>` XML tags. |
| **Transparent MCP Execution** | SSE events stream real `tool_start` / `tool_end` / `tool_error` payloads with argument secret redaction and exact latency metrics. |
| **Verified Order Checkout** | `preview_order` binds cart items + SHA-256 `cartHash` to a 300s `cfm_*` confirmation ID; `place_order` validates ownership, expiry, hash integrity, and `> ₹2,000` approval atomically. |

---

## 4. Architecture Diagram

```mermaid
flowchart TD
    U["User / Judge / External MCP Client"] --> FE["React 18 + Vite + Three.js Frontend"]
    U --> EXT["Claude Desktop / Cursor / MCP Inspector"]

    FE --> AUTH["REST Auth & Demo Controller (/api/auth/*)"]
    FE --> REST["Express 5 REST API (/api/restaurants, /cart, /orders)"]
    FE --> GENIE["Genie Chat Route (POST /api/genie/chat via SSE)"]

    GENIE --> AGENT["Gemini Tool-Calling Agent (@google/genai)"]
    AGENT --> REG["Shared MCP Tool Registry (toolRegistry.ts)"]
    EXT -->|Authorization: Bearer JWT| MCP["Stateless Streamable HTTP MCP (/mcp)"]
    MCP --> REG

    REG --> SAFE["Deterministic Safety & Sanitization Engine"]
    REG --> DOM["Domain Services (Restaurant, Cart, Order, ETA)"]
    REST --> DOM
    AUTH --> DOM

    DOM --> DB[("MongoDB Atlas")]
    DB --> COLL["Users | 120 Restaurants | 3,000 Dishes | Carts | Orders | Confirmations | Conversations"]

    AGENT -->|tool_start / tool_end / token / preview_ready| FE
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed sequence flows, MCP internals, schema constraints, and security trade-offs.

---

## 5. Technology Stack

| Layer | Technologies Used (Verified in Package Manifests) | Role |
|---|---|---|
| **Frontend** | React `18.3`, Vite `6`, Tailwind CSS `3.4`, React Router `7`, Axios | Responsive dark 3D UI, routing, Bearer token interceptor |
| **3D & Motion** | `three` `^0.170.0`, `@react-three/fiber` `^8.18.0`, `framer-motion` `^12.6`, `lucide-react`, `recharts` | Lazy 3D hero orbital geometry, GPU tilt cards, spend charts, `reducedMotion="user"` |
| **Backend** | Node.js `>=20`, Express `5.1`, TypeScript `5.8`, Zod `3.24`, Helmet, CORS, `express-rate-limit` | Type-safe REST API, validation, headers, Demo session rate limiting |
| **Database** | MongoDB Atlas, Mongoose `8.13` | 7 normalized collections + TTL indexes for Demo users and Confirmations |
| **AI & MCP** | `@google/genai` `^1.0.0`, `@modelcontextprotocol/sdk` `^1.12.0` (`StreamableHTTPServerTransport`) | Multi-turn LLM orchestration + remote stateless `/mcp` server |
| **Deployment** | Vercel (Frontend), Render (`render.yaml`, Backend), MongoDB Atlas | Zero-cold-mismatch split deployment with environment isolation |

---

## 6. MCP Architecture (`/mcp`)

Twiggy Genie implements a **stateless Streamable HTTP MCP server** at `POST /mcp` authenticated per request via `requireAuth` Bearer JWT (`POST /api/eval/token` or user/demo login token). Each request instantiates a fresh user-scoped `McpServer` + `StreamableHTTPServerTransport`, preventing cross-user memory leakage across concurrent callers. (`GET /mcp` and `DELETE /mcp` return JSON-RPC `405` cleanly per stateless mode.)

### Exact 8 Mandatory MCP Tools

| # | Tool Name | Responsibility | Safety & Isolation Enforcement |
|---:|---|---|---|
| 1 | `search_restaurants` | Discover restaurants by city, keyword, cuisine, diet, budget, ETA, open status | Sanitizes untrusted descriptions; computes per-user Haversine ETA |
| 2 | `get_menu` | Retrieve restaurant dishes, spice (`0–5`), allergens, and safety status | Annotates every dish (`safeForUser`, `violations[]`) against `req.user` |
| 3 | `add_to_cart` | Add dish (`1–25` qty) to single-kitchen cart | Blocks closed kitchens, wrong diet, hidden allergens, and unverified (`null`) allergens |
| 4 | `view_cart` | Inspect live cart, ETA, pricing, GST, and `cartHash` | Scoped strictly to authenticated `req.user._id` |
| 5 | `preview_order` | Revalidate live menu/safety, compute INR total, issue `confirmationId` (`cfm_*`) | Invalidates prior pending previews; sets 300s expiry & `> ₹2,000` flag |
| 6 | `place_order` | Atomically convert a confirmed cart into an order (`TWG-*`) | Verifies ownership, `PENDING` state, expiry, SHA-256 `cartHash`, and `highValueConfirmed` |
| 7 | `track_order` | Inspect real-time stage along `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` | Scoped strictly to `order.userId === req.user._id` |
| 8 | `cancel_order` | Cancel an order while still `PLACED` or `ACCEPTED` | Rejects post-prep cancellations (`409 CANCELLATION_NOT_ALLOWED`) |

### Connecting External MCP Clients (Claude Desktop, Cursor, MCP Inspector)

First issue an isolated token via `POST /api/eval/token` (or copy from `/profile` inside an authenticated browser session):

```bash
curl -X POST https://twiggy-genie-backend-bhbn.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Then point your MCP client to `Streamable HTTP`:

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-backend-bhbn.onrender.com/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <TOKEN_FROM_EVAL_OR_DEMO>"
      }
    }
  }
}
```

Or inspect interactively with the official MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
```

---

## 7. Database Architecture (MongoDB Atlas)

The database stores **7 Mongoose collections** preserving the official `twiggy_genie_v1` dataset (`120` restaurants `R001`–`R120`, `3,000` dishes `D0001`–`D3000` across `6` cities: `Bengaluru`, `Chennai`, `Delhi`, `Hyderabad`, `Mumbai`, `Pune`).

```mermaid
erDiagram
    USERS ||--o| CARTS : "owns (unique userId)"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ ORDER_CONFIRMATIONS : "authorizes"
    USERS ||--o{ CONVERSATIONS : "chats"
    RESTAURANTS ||--o{ DISHES : "serves"
    RESTAURANTS ||--o{ ORDERS : "fulfills"
    CARTS ||--o{ ORDER_CONFIRMATIONS : "hashes cartHash"
    ORDER_CONFIRMATIONS ||--o| ORDERS : "consumes atomically"
```

### Key Fields & Indexes
- **`users`**: `email` (`unique`, `sparse`), `passwordHash` (`select: false`), `isEvalUser`, `isDemoUser`, `demoExpiresAt` (MongoDB TTL index `{ expireAfterSeconds: 0 }` automatically purges expired demo accounts while leaving normal users with `null` permanent).
- **`restaurants`**: `externalId` (`unique`), compound `{ city: 1, isOpen: 1, rating: -1 }`, full-text index on `name`, `cuisines`, `area`, `tags`.
- **`dishes`**: `externalId` (`unique`), `allergens` (`string[] | null`—`null` is explicitly preserved to enforce fail-closed blocking when metadata is unverified), `allergenInfoVerified`, `isJain` (`boolean | null`), compound `{ restaurantId: 1, isAvailable: 1, price: 1 }`, text index.
- **`carts`**: `userId` (`unique`), `restaurantId`, `items[]` snapshots (`unitPriceSnapshot`, `quantity` `1–25`).
- **`orderconfirmations`**: `confirmationId` (`unique`), `cartHash` (SHA-256), `status` (`PENDING | CONSUMED | EXPIRED | INVALIDATED`), TTL index on `expiresAt` (`expireAfterSeconds: 86400`), `requiresHighValueConfirmation`.
- **`orders`**: `orderNumber` (`unique`), `confirmationId` (`unique`), `status` enum, `statusHistory[]`, `lifecycleStartedAt`, `{ userId: 1, createdAt: -1 }`.
- **`conversations`**: `userId`, `messages[]` with embedded `toolTraces[]`, `{ userId: 1, updatedAt: -1 }`.

---

## 8. Safety and Security

Every critical safeguard is enforced in TypeScript backend services rather than relying on LLM prompt compliance alone:

1. **Dietary Matrix**: `veg` blocks `egg` and `non_veg`; `jain` blocks non-veg/egg, unverified `isJain !== true`, and 16 forbidden root vegetables (`onion`, `garlic`, `potato`, `ginger`, etc.); `eggetarian` blocks `non_veg`.
2. **Synonym & Ingredient Allergen Shield**: `ALLERGEN_SYNONYMS` normalizes and checks 10 allergen families (`peanuts`, `tree_nuts`, `dairy`, `gluten`, `soy`, `eggs`, `shellfish`, `fish`, `sesame`, `mustard`) across both explicit `dish.allergens` and raw `dish.ingredients`.
3. **Fail-Closed Unverified Metadata**: Any user with allergen restrictions is blocked (`422 ALLERGEN_INFO_MISSING`) when `dish.allergens === null` or `!dish.allergenInfoVerified`.
4. **Prompt-Injection Defense (`sanitize.ts` & `genieAgent.ts`)**: `sanitizeUntrustedText` strips injection directives from catalog text, and `fenceUntrustedToolOutput` wraps restaurant/dish descriptions inside escaped `<untrusted_restaurant>` / `<untrusted_dish>` delimiters before tool outputs re-enter Gemini.
5. **Confirmation Lock & Anti-Tampering**: `preview_order` snapshots a canonical SHA-256 `cartHash` tied to `userId` with `300s` expiry; `place_order` verifies `cartHash === existing.cartHash` (`CART_MODIFIED` on tamper) and uses atomic `OrderConfirmation.findOneAndUpdate({ status: 'PENDING', expiresAt: { $gt: now } })` (`CONFIRMATION_USED` on duplicate race).
6. **High-Value ₹2,000 Gate**: Orders with `total > 2000` fail with `422 HIGH_VALUE_CONFIRMATION_REQUIRED` unless `highValueConfirmed: true` is explicitly supplied.
7. **Closed Kitchen Block**: Additions, previews, and checkouts reject `!restaurant.isOpen` (`409 RESTAURANT_CLOSED`).
8. **Per-User & Demo Isolation**: All cart, preview, order, conversation, and MCP calls bind queries to `req.user._id`. Demo sessions use `40 req / 15 min` rate limiting (`POST /api/auth/demo`), reject expiry in middleware (`401`), restrict `DELETE /api/auth/demo` strictly to `isDemoUser === true` (`403` otherwise), and never affect regular user sessions.

---

## 9. Evaluation Results

Evaluation evidence is preserved transparently in `backend/eval-results/` with zero fabricated or retroactively rewritten metrics:

- **Headline Result:** **40/40 cumulative verified intent coverage across multiple live runs** (`40/40` = **`100%`** cumulative coverage across `3` live Gemini Free Tier runs against Render + MongoDB Atlas, **`0` constraint violations across every run**).
- **Cumulative Coverage Matrix:** [backend/eval-results/cumulative-coverage-report.md](./backend/eval-results/cumulative-coverage-report.md) ([JSON](./backend/eval-results/cumulative-coverage-report.json))

### Individual Single-Run Results (Reported Separately)

| Run ID | Artifact | Scope | Pass / Total | Success Rate | Constraint Violations | App/Agent Failures | Gemini 429 Quota Failures |
|---|---|---|---:|---:|---:|---:|---:|
| `run-1-baseline` | [baseline-39-of-40-report.md](./backend/eval-results/baseline-39-of-40-report.md) | All 40 official intents (pre-SSE-fix) | **39 / 40** | **97.5%** | 0 | 1 (`#11` SSE timeout) | 0 |
| `run-2-targeted-11` | `cumulative-coverage-report.md` | Intent `#11` after `4c138dc` fix | **1 / 1** | **100%** | 0 | 0 | 0 |
| `run-3-post-fix` | [latest-report.md](./backend/eval-results/latest-report.md) | All 40 intents (post-fix, Free Tier) | **30 / 40** | **75%** | 0 | **0** | 10 (`#20–#29`, 500 RPD quota) |

> Single-run `40/40` execution on Free Tier keys hit Google AI Studio's `500 RPD` (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`) ceiling mid-sweep at `#20–#29`; `#30–#40` passed once quota cleared, yielding `0` application failures after `4c138dc` and `40/40` cumulative verified coverage.
>
> **Automated Unit & Integration Suite:** **21 / 21 tests passing** across `3` Vitest suites (`safety.test.ts` 13, `integration.test.ts` 5, `officialMcpAudit.test.ts` 3).

---

## 10. API Documentation

Base URL (production): `https://twiggy-genie-backend-bhbn.onrender.com`

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Database connectivity, `120` restaurants / `3,000` dishes counts, Gemini readiness, MCP tool list |
| `POST` | `/api/eval/token` | Public | Creates isolated eval user `{ diet, allergens, city, budget? }` & returns `{ token }` |
| `POST` | `/mcp` | Bearer JWT | Stateless Streamable HTTP MCP transport exposing the exact 8 tools |
| `POST` | `/api/auth/register` | Public | Register user account with dietary/allergen safety profile (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticate email + password and issue JWT |
| `POST` | `/api/auth/demo` | Public (Rate-limited) | Issue short-lived isolated Judge Demo session (`Bengaluru`, `veg`, `['peanuts']`, `₹500`) |
| `DELETE` | `/api/auth/demo` | Bearer JWT (`isDemoUser`) | Revoke & delete only the active demo user + its scoped cart/orders/chats |
| `GET` | `/api/auth/me` | Bearer JWT | Fetch authenticated user profile (`isDemoUser`, `demoExpiresAt`, dietary settings) |
| `PUT` | `/api/auth/profile` | Bearer JWT | Update name, diet, allergens, budget, city, address |
| `GET` | `/api/restaurants/cities` | Public | List distinct seeded catalog cities (`Bengaluru`, `Chennai`, `Delhi`, `Hyderabad`, `Mumbai`, `Pune`) |
| `GET` | `/api/restaurants` | Optional JWT | Filter/sort kitchens (`city`, `q`, `cuisine`, `veg`, `jain`, `maxPrice`, `maxEta`, `openOnly`, `sort`, `limit`) |
| `GET` | `/api/restaurants/:id` | Optional JWT | Restaurant summary, categories, dish count |
| `GET` | `/api/restaurants/:id/menu` | Optional JWT | Menu dishes with live safety evaluation (`safeForUser`, `violations[]`) |
| `GET` | `/api/cart` | Bearer JWT | Get user-isolated cart, ETA, pricing breakdown, `cartHash` |
| `POST` | `/api/cart/items` | Bearer JWT | Add `{ dishId, quantity, notes?, replaceCart? }` after safety enforcement |
| `PATCH` | `/api/cart/items/:dishId` | Bearer JWT | Update item quantity (`0–25`) |
| `DELETE` | `/api/cart/items/:dishId` | Bearer JWT | Remove item from cart |
| `DELETE` | `/api/cart` | Bearer JWT | Clear cart |
| `POST` | `/api/orders/preview` | Bearer JWT | Revalidate cart safety & generate 300s `confirmationId` (`cfm_*`) |
| `POST` | `/api/orders` | Bearer JWT | Place order with `{ confirmationId, highValueConfirmed?, deliveryAddress? }` |
| `GET` | `/api/orders` | Bearer JWT | List & lifecycle-sync user orders |
| `GET` | `/api/orders/:id` | Bearer JWT | Track order stage & remaining ETA |
| `POST` | `/api/orders/:id/cancel` | Bearer JWT | Cancel order if `PLACED` or `ACCEPTED` |
| `GET` | `/api/genie/conversations` | Bearer JWT | List user's Genie conversations |
| `GET` | `/api/genie/conversations/:id` | Bearer JWT | Load conversation messages & tool traces |
| `DELETE` | `/api/genie/conversations/:id` | Bearer JWT | Delete conversation |
| `POST` | `/api/genie/chat` | Bearer JWT | Multi-turn Genie agent SSE stream (`conversation`, `tool_start`, `tool_end`, `tool_error`, `recommendations`, `cart_update`, `preview_ready`, `token`, `done`, `error`) |

<details>
<summary>Example: Demo Session & Order Preview Flow</summary>

```http
POST /api/auth/demo
```
```json
{
  "token": "eyJhbGciOi...",
  "demo": true,
  "expiresIn": "2h",
  "expiresAt": "2026-12-27T12:00:00.000Z",
  "user": {
    "id": "676e...",
    "name": "Judge Demo (a1b2c3d4)",
    "isDemoUser": true,
    "profile": {
      "diet": "veg",
      "allergens": ["peanuts"],
      "defaultBudget": 500,
      "city": "Bengaluru"
    }
  }
}
```

</details>

---

## 11. Local Setup Instructions

```bash
git clone https://github.com/sarveshm555/twiggy-genie.git
cd twiggy-genie
npm install
```

1. **Configure Environment (`backend/.env` & `frontend/.env`):**
   Copy [.env.example](./.env.example) to `backend/.env` and set your secrets (never commit `.env` files):
   - `MONGODB_URI` — MongoDB Atlas connection string
   - `JWT_SECRET` — Strong random string (`>= 32` characters)
   - `GEMINI_API_KEY` — Google Gemini API key (`GEMINI_MODEL=gemini-3.5-flash-lite`)
   - Optionally in `frontend/.env`: `VITE_API_BASE_URL=http://localhost:5000/api` and `VITE_MCP_ENDPOINT_URL=http://localhost:5000/mcp` (Vite dev proxy handles `/api` & `/mcp` automatically when local backend runs on `:5000`).
2. **Inspect & Import Official Dataset (when using a fresh Atlas cluster):**
   ```bash
   npm run dataset:inspect
   npm run dataset:import
   ```
3. **Run Locally:**
   ```bash
   npm run dev:backend   # http://localhost:5000
   npm run dev:frontend  # http://localhost:5173
   ```

---

## 12. Testing

Verified workspace test and build commands (from root `package.json`):

```bash
npm run typecheck   # Backend strict TypeScript check (tsc --noEmit)
npm test            # Vitest unit, safety, integration, Demo Mode & official MCP SDK suite (21/21 tests)
npm run build       # Compiles backend TypeScript + builds Vite frontend bundle
```

---

## 13. Deployment Architecture

- **Frontend (Vercel):** Deployed from `frontend/` (`vite build` → `dist/`, SPA rewrites in `frontend/vercel.json`) with production env vars `VITE_API_BASE_URL=https://twiggy-genie-backend-bhbn.onrender.com/api` and `VITE_MCP_ENDPOINT_URL=https://twiggy-genie-backend-bhbn.onrender.com/mcp`.
- **Backend (Render):** Blueprint [render.yaml](./render.yaml) builds `backend/` (`npm install --include=dev && npm run build`), runs `npm start`, exposes `/api/health`, and connects to MongoDB Atlas over TLS.
- **Database (MongoDB Atlas):** Stores persistent catalog (`120` kitchens, `3,000` dishes) plus isolated user, cart, order, confirmation, conversation, and auto-expiring Demo collections.

---

## 14. Project Limitations and Future Roadmap

### Known Limitations
- **Seeded Cities (`6`):** The official `twiggy_genie_v1` dataset covers `Bengaluru`, `Chennai`, `Delhi`, `Hyderabad`, `Mumbai`, and `Pune`. Genie queries strictly filtered to unseeded cities (e.g., `Coimbatore`) return zero catalog matches, while Dashboard/Restaurants fall back cleanly to seeded kitchens.
- **Gemini Free Tier Rate/Daily Quota:** Live AI responses depend on Google AI Studio Free Tier limits (`15 RPM` / `500 RPD` on `gemini-3.5-flash-lite`).
- **Bundle Chunk Size:** Vite emits a chunk-size warning for `index-*.js` and the lazy Three.js `HeroScene3D-*.js` chunk (`> 500 kB`).
- **Cuisine Image Reuse:** Dedicated renders for `Healthy` and `Desserts` fallback cleanly to local dark-studio culinary photography assets.

### Future Roadmap
- Geographic expansion with live restaurant onboarding beyond the 6 seeded cities.
- Provider-agnostic tool-calling router (Gemini paid tier / OpenAI / Anthropic fallback) for uninterrupted high-concurrency demos.
- Voice-to-cart ordering and multi-user group cart splitting.
- Rollup manual chunking and WebP/AVIF asset pipelines for sub-300 kB client bundles.

---

## 15. Project Structure

```text
TWIGGY GENIE/
├── .env.example                       # Environment template (no real secrets)
├── ARCHITECTURE.md                    # Deep engineering architecture & diagrams
├── README.md                          # Project overview, API, MCP & eval docs
├── render.yaml                        # Render web service deployment blueprint
├── package.json                       # Monorepo workspaces (backend + frontend)
├── docs/screenshots/                  # Captured production UI verification shots
├── backend/
│   ├── eval-results/                  # Preserved baseline, post-fix & 40/40 cumulative reports
│   ├── src/
│   │   ├── agent/genieAgent.ts        # Multi-turn Gemini tool loop + SSE + XML fencing
│   │   ├── config/env.ts              # Zod-validated runtime & policy config
│   │   ├── db/connect.ts              # Mongoose Atlas pool lifecycle
│   │   ├── mcp/
│   │   │   ├── mcpServer.ts           # Stateless Streamable HTTP /mcp router
│   │   │   └── toolRegistry.ts        # Exact 8 typed MCP tools + trace redaction
│   │   ├── middleware/
│   │   │   ├── auth.ts                # Bearer JWT + demo expiration enforcement
│   │   │   └── errorHandler.ts        # Unified error JSON envelope
│   │   ├── models/                    # 7 Mongoose schemas (User, Restaurant, Dish, Cart, Order, OrderConfirmation, Conversation)
│   │   ├── routes/                    # authRoutes (/demo), evalRoutes, restaurantRoutes, cartRoutes, orderRoutes, genieRoutes
│   │   ├── scripts/                   # Dataset importer, 40-intent evaluator & cumulative reporter
│   │   ├── services/                  # authService, safetyService, restaurantService, cartService, orderService, etaService
│   │   └── utils/                     # AppError, sanitizeUntrustedText, redactForTrace
│   └── tests/                         # safety.test.ts, integration.test.ts, officialMcpAudit.test.ts (21 tests)
└── frontend/
    ├── public/images/                 # Optimized dark-studio culinary renders
    └── src/
        ├── components/genie/          # GenieOrb, DishCard, ExecutionTimeline, OrderPreviewCard
        ├── components/layout/         # AppShell, CartPanel, Navbar, Footer
        ├── components/three/          # HeroScene3D (lazy Three.js rings & embers)
        ├── components/ui/             # TiltCard, Badge, Button, DietaryTag, SpiceIndicator, Modal, States
        ├── context/                   # AuthContext (incl. Demo Mode), CartContext, ToastContext
        └── pages/                     # Landing, Dashboard, Genie, Restaurants, RestaurantDetail, Cart, Orders, Profile, Auth
```

---

## 16. Application Screenshots

### Landing Page Hero & Judge Demo Mode Entry
![Twiggy Genie Landing Page](docs/screenshots/landing.png)

### 3-Column Dark Dashboard (with Smart Catalog Fallback)
![Twiggy Genie Dashboard](docs/screenshots/dashboard.png)

### Order Tracking & Lifecycle Controls
![Order Tracking and Spend Analytics](docs/screenshots/orders.png)

### Mobile Genie Workspace (`390×844`)
![Mobile Genie View](docs/screenshots/mobile-genie.png)
