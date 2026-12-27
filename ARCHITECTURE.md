# Twiggy Genie — Technical Architecture Specification

> Technical engineering blueprint for **Twiggy Genie** (India AI Open 2026 — Round 2). Every diagram, schema, state transition, and policy documented below corresponds directly to the TypeScript backend (`backend/src`) and React/Three.js frontend (`frontend/src`).

---

## 1. System Overview

Twiggy Genie separates conversational probabilistic reasoning (Gemini tool calling) from deterministic commerce execution, safety enforcement, and cryptographic checkout guarantees:

1. **LLM Client Layer**: Gemini `@google/genai` inside `backend/src/agent/genieAgent.ts` and external MCP clients (Claude Desktop, Cursor, MCP Inspector) connecting over `/mcp`.
2. **Unified Tool Execution Layer**: `backend/src/mcp/toolRegistry.ts` exposes the exact `8` mandatory MCP tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`). Both internal Gemini turns and external `/mcp` callers execute the exact same typed handlers and domain services.
3. **Domain & Policy Services**: Deterministic TypeScript rules compute dietary compatibility, ingredient/allergen blocks, delivery Haversine ETA, INR pricing (`₹35` delivery fee free at `>= ₹499`, `5%` GST), confirmation hashes (`SHA-256`), and order state progression.
4. **Persistence Layer**: 7 MongoDB Atlas collections via Mongoose, including automatic TTL eviction for expired `demoExpiresAt` users and `orderconfirmations`.

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces"]
        WEB["React 18 + Vite + Three.js Web App<br/>https://twiggy-genie-weld-kappa.vercel.app"]
        EXT["External MCP Clients<br/>(Claude Desktop, Cursor, MCP Inspector)"]
    end

    subgraph Edge["Express 5 API Gateway (Render)"]
        SEC["Helmet + CORS + Express Trust Proxy + express-rate-limit"]
        AUTHMW["JWT Auth Middleware (requireAuth / optionalAuth)"]
        MCPTX["Stateless Streamable HTTP (/mcp)"]
        SSETX["SSE Chat Stream (/api/genie/chat)"]
        RESTAPI["REST Routes (/api/auth, /eval, /restaurants, /cart, /orders)"]
    end

    subgraph Core["Agent & Deterministic Core"]
        AGENT["genieAgent.ts<br/>Gemini 3.5 Flash Lite + XML Prompt Fencing"]
        TOOLS["toolRegistry.ts<br/>Zod Input Validation + Secret Redaction"]
        SAFETY["safetyService.ts + sanitize.ts<br/>Fail-Closed Diet, Jain, Allergens, Prompt Defense"]
        DOMAIN["Commerce Services<br/>restaurantService | cartService | orderService | etaService | authService"]
    end

    DB[("MongoDB Atlas<br/>twiggy_genie_v1 (120 Kitchens, 3,000 Dishes)")]

    WEB --> SEC
    EXT -->|"POST /mcp (Bearer JWT)"| SEC
    SEC --> AUTHMW
    AUTHMW --> MCPTX
    AUTHMW --> SSETX
    AUTHMW --> RESTAPI

    MCPTX --> TOOLS
    SSETX --> AGENT
    AGENT --> TOOLS
    TOOLS --> DOMAIN
    RESTAPI --> DOMAIN
    DOMAIN --> SAFETY
    DOMAIN --> DB
```

---

## 3. Frontend Architecture

The frontend (`frontend/src`) is organized around modular contexts, reusable UI primitives, dark-studio visuals, and accessibility compliance:

- **Routing & Code Splitting ([`frontend/src/App.jsx`](./frontend/src/App.jsx))**:
  - Public marketing/hero route `/` ([`LandingPage.jsx`](./frontend/src/pages/LandingPage.jsx)) lazy-loads [`HeroScene3D.jsx`](./frontend/src/components/three/HeroScene3D.jsx) via `React.lazy` + `Suspense`, avoiding blocking initial hydration while rendering rotating `@react-three/fiber` torus rings, wireframe geometry, and ember points.
  - Application routes `/dashboard`, `/genie`, `/restaurants`, `/restaurants/:id`, `/cart`, `/orders`, `/profile` render inside the 3-column responsive [`AppShell.jsx`](./frontend/src/components/layout/AppShell.jsx) (left sidebar + scrollable stage + sticky right Cart or Execution Trace panel + mobile slide-over drawers).
- **Motion & Accessibility ([`frontend/src/main.jsx`](./frontend/src/main.jsx))**:
  - Wraps the root tree in `<MotionConfig reducedMotion="user">` and `<ToastProvider>`.
  - [`TiltCard.jsx`](./frontend/src/components/ui/TiltCard.jsx) applies lightweight mouse-tracked `perspective(900px) rotateX/Y` transforms and automatically disables tilt on `prefers-reduced-motion: reduce`.
- **State Contexts**:
  - [`AuthContext.jsx`](./frontend/src/context/AuthContext.jsx): Manages `token` (`localStorage` via `api.js`), `user`, `isDemoMode` (strictly derived from `user?.isDemoUser === true`), `login`, `register`, `startDemo`, `exitDemo`, `updateProfile`, and `logout`.
  - [`CartContext.jsx`](./frontend/src/context/CartContext.jsx): Automatically syncs or resets `EMPTY_CART` whenever `isAuthenticated` changes.
- **API & Streaming ([`api.js`](./frontend/src/lib/api.js), [`GeniePage.jsx`](./frontend/src/pages/GeniePage.jsx))**:
  - Axios (`timeout: 45000`) attaches `Authorization: Bearer <token>` on REST calls.
  - Chat uses `fetch()` with `ReadableStream` SSE parsing (`event:` + `data:` frames) to update streaming assistant messages, live MCP tool trace rows, dish recommendation cards, order preview snapshots, and live cart totals in real time.

---

## 4. Backend Architecture

Bootstrapped in [`server.ts`](./backend/src/server.ts) and wired in [`app.ts`](./backend/src/app.ts):

- **`config/env.ts`**: Validates runtime configuration on startup with Zod (`PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `DEMO_TOKEN_EXPIRES_IN`, `DEMO_SESSION_TTL_SECONDS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, pricing and confirmation TTL defaults) and rejects `dev-only-` secrets when `NODE_ENV=production`.
- **`middleware/`**: `auth.ts` (`extractBearerToken`, `requireAuth`, `optionalAuth`) and `errorHandler.ts` mapping `ZodError`, `AppError` (22 structured error codes), and uncaught errors cleanly.
- **`routes/`**: Thin Express routers delegating validation cleanly to Zod schemas and domain logic to `services/`. `app.set('trust proxy', 1)` ensures accurate per-IP rate limiting behind Render's proxy.

---

## 5. AI Agent Architecture (`genieAgent.ts`)

`runGenieAgentTurn` orchestrates a bounded multi-turn function-calling loop (`MAX_TOOL_ITERATIONS = 8`, `temperature: 0.2`) using `@google/genai`:

1. Loads up to 16 prior conversation messages (`toGeminiHistory`).
2. Builds an authoritative `systemInstruction` embedding the authenticated user's real DB profile (`diet`, `allergens`, `city`, `defaultBudget`, `address`).
3. Passes 8 typed `GEMINI_TOOL_DECLARATIONS` identical in semantics to the `/mcp` tools.
4. Executes `ai.models.generateContent(...)` guarded by a `45,000 ms` `Promise.race` timeout.
5. For every function call emitted:
   - Assigns `traceId` & `stepNumber`, emits `tool_start` over SSE.
   - Runs `executeMcpTool(toolName, toolArgs, user)`.
   - Redacts any secret keys or tokens via `redactForTrace`.
   - Classifies policy blocks (`DIETARY_VIOLATION`, `ALLERGEN_VIOLATION`, `ALLERGEN_INFO_MISSING`, `RESTAURANT_CLOSED`, `HIGH_VALUE_CONFIRMATION_REQUIRED`, etc.) cleanly as `BLOCKED` trace status.
   - Emits `tool_end` or `tool_error` plus domain side-channel events (`recommendations`, `cart_update`, `preview_ready`).
   - Wraps returned `search_restaurants` / `get_menu` text fields with XML boundaries (`fenceUntrustedToolOutput`) before appending `functionResponse` back into Gemini history.
6. Streams final text chunks via SSE `token` events and persists both conversation messages and full tool trace snapshots in MongoDB (`Conversation`).

---

## 6. MCP Communication Architecture (`/mcp`)

Implemented in [`mcpServer.ts`](./backend/src/mcp/mcpServer.ts):

- Uses `@modelcontextprotocol/sdk` (`McpServer` + `StreamableHTTPServerTransport` with `sessionIdGenerator: undefined`).
- **Stateless Per-Request Scoping**: Every `POST /mcp` executes `requireAuth`, resolving `req.user` from PostgreSQL/MongoDB `User` via JWT `sub`. A fresh `McpServer` instance registers all 8 tools bound in closure to that single `req.user` and closes cleanly on `res.on('close')`.
- **Rationale**: Eliminates shared-server session cache growth on memory-constrained Render containers and makes horizontal/cross-user isolation impossible at the transport layer.

---

## 7. Detailed Tool Execution Lifecycle

```mermaid
sequenceDiagram
    participant C as MCP Client / Gemini Agent
    participant R as toolRegistry.executeMcpTool
    participant Z as Zod Input Schema
    participant S as Domain + Safety Service
    participant DB as MongoDB Atlas

    C->>R: executeMcpTool(toolName, rawArgs, user)
    R->>Z: z.object(tool.inputShape).safeParse(rawArgs)
    alt Invalid Input Schema
        Z-->>C: { ok: false, error: VALIDATION_ERROR }
    else Valid Input
        R->>R: redactForTrace(parsedArgs)
        R->>S: tool.handler(user, parsedArgs)
        S->>DB: Query/mutate scoped by user._id
        alt Safety or Policy Violation (AppError)
            S-->>R: throw AppError(statusCode, code, message)
            R-->>C: { ok: false, error, durationMs }
        else Success
            S-->>R: domain DTO
            R-->>C: { ok: true, data, resultSummary, argsRedacted, durationMs }
        end
    end
```

---

## 8. Database Schema and ER Diagram

```mermaid
erDiagram
    USERS {
        ObjectId _id PK
        string name
        string email UK "sparse"
        string passwordHash "select:false"
        boolean isEvalUser
        boolean isDemoUser
        date demoExpiresAt "TTL expireAfterSeconds:0"
        object profile "diet, allergens[], defaultBudget, city, address, location"
    }

    RESTAURANTS {
        ObjectId _id PK
        string externalId UK "R001..R120"
        string name
        string city
        string[] cuisines
        boolean isOpen
        boolean isPureVeg
        boolean hasJainOptions
        number basePrepTimeMin
        object location "lat, lng"
    }

    DISHES {
        ObjectId _id PK
        string externalId UK "D0001..D3000"
        ObjectId restaurantId FK
        string restaurantExternalId
        string name
        number price
        string dietType "veg | egg | non_veg"
        boolean isJain "nullable"
        number spiceLevel "0..5"
        string[] allergens "nullable - null fails closed"
        boolean allergenInfoVerified
        boolean isAvailable
    }

    CARTS {
        ObjectId _id PK
        ObjectId userId UK,FK
        ObjectId restaurantId FK
        string restaurantExternalId
        array items "dishId, quantity, priceSnapshot"
    }

    ORDER_CONFIRMATIONS {
        ObjectId _id PK
        string confirmationId UK "cfm_*"
        ObjectId userId FK
        ObjectId cartId FK
        string cartHash "SHA-256"
        object pricing "INR breakdown"
        boolean requiresHighValueConfirmation
        string status "PENDING | CONSUMED | EXPIRED | INVALIDATED"
        date expiresAt "TTL +24h archive"
    }

    ORDERS {
        ObjectId _id PK
        string orderNumber UK "TWG-*"
        ObjectId userId FK
        ObjectId restaurantId FK
        string confirmationId UK
        boolean highValueConfirmed
        string status "PLACED..DELIVERED | CANCELLED"
        array statusHistory
        date lifecycleStartedAt
    }

    CONVERSATIONS {
        ObjectId _id PK
        ObjectId userId FK
        string title
        array messages "content, toolTraces[], recommendedItems[]"
    }

    USERS ||--o| CARTS : has
    USERS ||--o{ ORDERS : places
    USERS ||--o{ ORDER_CONFIRMATIONS : previews
    USERS ||--o{ CONVERSATIONS : owns
    RESTAURANTS ||--o{ DISHES : contains
    ORDER_CONFIRMATIONS ||--o| ORDERS : fulfills
```

---

## 9. Authentication and Authorization

Three JWT-backed identities share one uniform authorization pipeline (`requireAuth`), with strict scope boundaries:

| Session Type | Creation Route | Profile Storage | Expiry (`JWT` + DB) | Scope / Restrictions |
|---|---|---|---|---|
| **Standard User** | `POST /api/auth/register` / `/login` | `User` (`email` + `bcrypt` cost 10) | `JWT_EXPIRES_IN` (`7d`) | Isolated to own `user._id`; cannot invoke `DELETE /api/auth/demo` (`403`) |
| **Evaluator Token** | `POST /api/eval/token` | `User` (`isEvalUser: true`) | `EVAL_TOKEN_EXPIRES_IN` (`2h`) | Automated eval / external MCP clients; isolated per call |
| **Judge Demo** | `POST /api/auth/demo` (rate-limited) | `User` (`isDemoUser: true`, `demoExpiresAt`) | `DEMO_TOKEN_EXPIRES_IN` (`2h`) + middleware `demoExpiresAt` check | No credentials/password login; isolated per session; revocable via `DELETE /api/auth/demo` |

- `verifyAuthToken` rejects missing/malformed Bearer headers (`401`).
- Demo accounts have no `email` or `passwordHash`, preventing credential sign-in hijack.
- Attempting `DELETE /api/auth/demo` as a normal registered user fails closed with `403 FORBIDDEN`.

---

## 10. Demo Session Architecture

```mermaid
sequenceDiagram
    participant J as Judge Browser
    participant FE as React AuthContext
    participant RL as express-rate-limit (40/15m)
    participant BE as POST/DELETE /api/auth/demo
    participant DB as MongoDB Atlas (Users + TTL)

    J->>FE: Click "Try Live Demo"
    FE->>RL: POST /api/auth/demo
    RL->>BE: Pass rate check
    BE->>DB: User.create({ isDemoUser: true, demoExpiresAt: now+2h, Bengaluru/Veg/Peanuts/500 })
    BE-->>FE: 201 { token, user, demo: true, expiresAt }
    FE->>FE: Store Bearer token & set isDemoMode = user.isDemoUser
    FE-->>J: Render "LIVE DEMO · NO SIGN-IN REQUIRED" + /dashboard

    Note over J,DB: All Genie, REST & /mcp actions execute identically to standard users, scoped by user._id

    alt Judge clicks "Exit Demo"
        FE->>BE: DELETE /api/auth/demo (Bearer token)
        BE->>BE: Assert req.user.isDemoUser === true (403 otherwise)
        BE->>DB: Delete demo user & its scoped Cart/Confirmations/Orders/Conversations
        FE->>FE: Clear token & redirect to /
    else Token expires (>2h)
        DB-->>DB: MongoDB TTL index removes expired demo User automatically
        BE-->>J: requireAuth rejects any stale JWT with 401 UNAUTHORIZED
    end
```

---

## 11. User Isolation

Cross-user access is architecturally prevented in every data access function:
- **Carts**: Unique per `userId` (`Cart.findOne({ userId: user._id })`).
- **Order Previews**: `OrderConfirmation` stores `userId` and verifies `String(existing.userId) === String(user._id)` before validating `cartHash` or expiry.
- **Orders & Tracking**: `findUserOrder` queries `{ orderNumber, userId: user._id }`—unauthorized order IDs return `404 NOT_FOUND` without revealing existence.
- **Conversations**: Every read/write/delete filters on `{ _id, userId: req.user._id }`.

---

## 12. Dietary and Allergen Safety Pipeline (`safetyService.ts`)

1. **Kitchen Open Gate**: Rejects closed restaurants (`409 RESTAURANT_CLOSED`) on both `add_to_cart` and checkout (`preview_order` / `place_order`).
2. **Dish Availability**: Rejects unavailable items (`409 DISH_UNAVAILABLE`).
3. **Dietary Validation**:
   - `veg`: rejects `egg` and `non_veg` (`422 DIETARY_VIOLATION`).
   - `jain`: rejects `egg`/`non_veg`, `dish.isJain !== true`, or any root-vegetable token across `name`, `description`, `ingredients`, `tags` (`422 DIETARY_VIOLATION`).
   - `eggetarian`: rejects `non_veg` (`422 DIETARY_VIOLATION`).
4. **Fail-Closed Allergen Verification**:
   - Only checked when `user.profile.allergens.length > 0`.
   - If `!dish.allergenInfoVerified` or `dish.allergens === null`, rejects immediately with `422 ALLERGEN_INFO_MISSING`.
   - Otherwise checks normalized `ALLERGEN_SYNONYMS` tokens against both `dish.allergens` and `dish.ingredients`, rejecting matches with `422 ALLERGEN_VIOLATION`.

---

## 13. Prompt-Injection Defense (`sanitize.ts`)

Untrusted catalog text cannot override safety policies or agent behavior:
- **Sanitization on Read & Serialization**: `sanitizeUntrustedText` strips control characters and neutralizes regex-matched injection directives (`ignore previous instructions`, `system prompt:`, `override safety`, `automatically place order`, fake role tags, etc.) into `[removed untrusted directive]`.
- **Structural Delimiter Fencing**: `wrapUntrustedForPrompt` escapes `<` / `>` and encloses catalog text in `<untrusted_restaurant>...</untrusted_restaurant>` and `<untrusted_dish>...</untrusted_dish>`.
- **Authoritative System Constraints + Backend Enforcement**: Even if an adversarial string slipped past text fencing and tricked the LLM into invoking `add_to_cart` or `place_order`, backend safety checks, `confirmationId` verification, and high-value checks reject unauthorized mutations deterministically.

---

## 14. Confirmation & Order-Placement Lifecycle

```mermaid
stateDiagram-v2
    [*] --> CartReady: Safe items added
    CartReady --> ConfirmationPending: preview_order() computes SHA-256 cartHash & cfm_* (300s TTL)
    ConfirmationPending --> Invalidated: User calls preview_order() again (supersedes prior PENDING)
    ConfirmationPending --> Expired: now > expiresAt -> 410 CONFIRMATION_EXPIRED
    ConfirmationPending --> CartModifiedError: cartHash mismatch -> 409 CART_MODIFIED
    ConfirmationPending --> HighValueBlocked: total > ₹2,000 without highValueConfirmed:true -> 422
    ConfirmationPending --> Placed: Atomic findOneAndUpdate(PENDING -> CONSUMED) + Order.create()
    Placed --> Accepted: +45s elapsed
    Accepted --> Preparing: +120s elapsed
    Preparing --> OutForDelivery: +300s elapsed
    OutForDelivery --> Delivered: +540s elapsed
    Placed --> Cancelled: cancel_order()
    Accepted --> Cancelled: cancel_order()
```

Order stage advancement (`syncOrderLifecycle` in [`orderService.ts`](./backend/src/services/orderService.ts)) computes status deterministically on read from `Date.now() - lifecycleStartedAt`, avoiding background timer fragility on ephemeral cloud containers.

---

## 15. SSE Streaming Architecture (`genieRoutes.ts`)

`POST /api/genie/chat` sets `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, and `X-Accel-Buffering: no`, emitting `conversation`, `tool_start`, `tool_end`, `tool_error`, `recommendations`, `cart_update`, `preview_ready`, `token`, `done`, and `error` events. A `12,000 ms` `: keepalive` heartbeat prevents Render reverse proxies from terminating quiet sockets during multi-step tool loops, while the `45,000 ms` `Promise.race` guard in `genieAgent.ts` prevents stalled upstream Gemini sockets from hanging indefinitely.

---

## 16. Error Handling & Retries

- **Live Chat UI ([`GeniePage.jsx`](./frontend/src/pages/GeniePage.jsx))**: Translates upstream `429` (`RESOURCE_EXHAUSTED`), `503` (`UNAVAILABLE`), and `404` model errors into readable guidance without leaving stuck loading spinners.
- **Evaluation Harness ([`eval.ts`](./backend/src/scripts/eval.ts))**: Uses sequential pacing + backoff/retry on transient `429`/`503` responses with isolated per-intent tokens so retries never reuse confirmations or duplicate orders.

---

## 17. Deployment Architecture

- **Vercel (Frontend)**: Automated `vite build` serving static assets and SPA routing via `vercel.json`, pointing `VITE_API_BASE_URL` and `VITE_MCP_ENDPOINT_URL` to Render HTTPS origins.
- **Render (Backend)**: Configured via [`render.yaml`](./render.yaml) on Node runtime (`rootDir: backend`) connecting to MongoDB Atlas over TLS (`maxPoolSize: 20`).

---

## 18. Performance Considerations

- **Lazy 3D Scene Loading**: `Three.js` and `@react-three/fiber` (`826.19 kB` chunk) load lazily only on `/`, keeping dashboard, restaurants, cart, and Genie pages crisp.
- **Compound & Text MongoDB Indexes**: Fast filtered queries over `120` kitchens (`{ city: 1, isOpen: 1, rating: -1 }`) and `3,000` dishes (`{ restaurantId: 1, isAvailable: 1, price: 1 }`).
- **GPU Transform Hints**: CSS 3D hover tilt cards animate `transform` without forcing layout reflows and honor `prefers-reduced-motion`.

---

## 19. Security Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| **Stateless `/mcp` per-request server instance** | Zero cross-user memory leakage; horizontal statelessness on Render | Minor per-request `McpServer` initialization overhead |
| **CORS permissive callback + mandatory Bearer JWT** | Supports arbitrary local/remote MCP Inspector & Claude/Cursor clients | Auth relies strictly on signed JWT (`HS256`) rather than cookie CSRF tokens |
| **MongoDB TTL + Middleware Expiry on Demo Users** | Zero cron dependency and bounded Atlas storage growth | MongoDB TTL monitor runs ~every 60s; middleware `demoExpiresAt` check closes the exact-second window immediately |
| **Fail-closed `allergens: null` rule** | Eliminates false-safe recommendations on incomplete datasets | Unverified dishes in seeded kitchens are conservatively blocked for allergy profiles |

---

## 20. Current Limitations and Future Improvements

- **Official Catalog Coverage**: Seeded dataset covers 6 Indian cities; new user profiles outside those 6 cities trigger UI catalog fallback rather than returning empty screens cleanly.
- **Gemini Free Tier Limits**: Back-to-back high-volume evaluations hit Google's `500 RPD` cap; adding a configurable fallback LLM provider adapter would eliminate Free Tier throttling.
- **Client Bundle Splitting**: Further splitting `recharts` and route bundles cleanly via Rollup `manualChunks` would reduce `index-*.js` below Vercel's 500 kB heuristic threshold.
