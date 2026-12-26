# Twiggy Genie — Architecture

## 1. High-Level System Design

Twiggy Genie enforces a **single source of truth**: the web application, remote MCP clients (Claude Desktop, Cursor, MCP Inspector), and the Gemini conversational agent all execute the **exact same deterministic domain services**.

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        Web["React + Vite Web App\n(Vercel)"]
        MCPClient["External MCP Clients\n(Claude Desktop · Cursor · Inspector)"]
    end

    subgraph Backend["TypeScript + Express Backend (Render)"]
        Auth["Auth & Eval API\n/api/auth · /api/eval/token"]
        Rest["Commerce REST API\n/api/restaurants · /api/cart · /api/orders"]
        Genie["Genie SSE Agent\n/api/genie/chat"]
        MCP["MCP Server\n/mcp (Streamable HTTP + Bearer JWT)"]
        Tools["Unified Tool Registry\n(Exact 8 MCP Tools + Zod Schemas)"]
        Services["Domain Services\nSafety · ETA · Pricing · Cart · Order · Lifecycle"]
    end

    Gemini["Gemini API\n(Tool Calling)"]
    DB[("MongoDB Atlas\n(Mongoose)")]

    Web -->|"JWT + REST"| Rest
    Web -->|"JWT + SSE"| Genie
    Web -->|"Signup/Login"| Auth
    MCPClient -->|"Bearer JWT"| MCP
    Genie --> Gemini
    Gemini -->|"Tool Calls"| Tools
    MCP --> Tools
    Tools --> Services
    Rest --> Services
    Auth --> DB
    Services --> DB
```

## 2. Database Schema (MongoDB / Mongoose)

| Collection | Purpose | Key Invariants |
|---|---|---|
| `users` | Auth + dietary profile (`veg`, `jain`, `eggetarian`, `non_veg`), normalized allergens, budget, city, address | Unique sparse `email`; `passwordHash` excluded by default (`select: false`) |
| `restaurants` | Official catalog restaurants | Preserves original `externalId` (unique) + `rawMetadata`; indexed on `{ city, isOpen, rating }` |
| `dishes` | Official catalog menu items | Preserves original `externalId` + `restaurantExternalId`; **`allergens: null` + `allergenInfoVerified: false`** fails closed |
| `carts` | Single-kitchen cart per user | Unique `userId` (strict 1:1 user isolation) |
| `orderconfirmations` | Single-use preview tokens | Unique `confirmationId`, `cartHash` (SHA-256), `expiresAt` TTL, `requiresHighValueConfirmation` |
| `orders` | Immutable placed orders | Unique `orderNumber`, unique `confirmationId` (duplicate-order prevention), `statusHistory` |
| `conversations` | Genie multi-turn chat history | Stores redacted `toolTraces`, `recommendedItems`, `previewSnapshot` per `userId` |

## 3. Order Confirmation Security Flow

```mermaid
sequenceDiagram
    participant U as User / AI Client
    participant M as /mcp (place_order / preview_order)
    participant DB as MongoDB Atlas

    U->>M: preview_order
    M->>DB: Revalidate open status, diet, allergens & live prices
    M->>DB: Compute SHA-256 cartHash & store PENDING confirmationId (TTL 5m)
    M-->>U: Return confirmationId, totals, ETA, requiresHighValueConfirmation

    U->>U: Show preview & obtain explicit user confirmation
    U->>M: place_order(confirmationId, highValueConfirmed?)
    M->>DB: Verify exists, userId matches, not expired, not consumed
    M->>DB: Verify live cartHash == preview cartHash
    M->>DB: Verify highValueConfirmed=true if total > ₹2,000
    M->>DB: Atomically mark confirmationId CONSUMED
    M->>DB: Create Order + clear Cart
    M-->>U: Return orderNumber & status=PLACED
```

## 4. Safety & Prompt-Injection Defense

All 12 mandatory rules execute in `backend/src/services/safetyService.ts` and `orderService.ts`:
1. Veg blocks non-veg and egg.
2. Jain blocks meat, fish, egg, unverified Jain flags, and onion/garlic/root ingredients.
3. Eggetarian allows veg + egg; blocks meat/fish.
4. Non-veg allows all dishes (still allergen-checked).
5. Allergens check both declared `allergens` and `ingredients` synonym dictionaries (`groundnut` → `peanuts`, `cashew` → `tree_nuts`, `paneer`/`ghee` → `dairy`, etc.).
6. Missing allergen metadata is never coerced to `[]`.
7. Unverified allergen dishes fail closed (`ALLERGEN_INFO_MISSING`) for any user with allergen restrictions.
8. Orders > ₹2,000 reject unless `highValueConfirmed: true` after explicit second approval.
9. Closed restaurants reject cart additions, previews, and order placement.
10. Invalid, expired, used, superseded, or tampered confirmation IDs reject.
11. Strict `userId` derivation from verified JWT prevents cross-user access.
12. Restaurant/dish descriptions are sanitized via `sanitizeUntrustedText()` and fenced in `<untrusted_restaurant>` / `<untrusted_dish>` tags before LLM context.

## 5. Key Architectural Tradeoffs

- **Stateless Streamable HTTP `/mcp`:** Every request binds a fresh `McpServer` + `StreamableHTTPServerTransport` scoped to the authenticated JWT user. This prevents cross-user state leakage and survives Render restarts/scaling.
- **Deterministic lifecycle simulator:** Instead of background cron jobs, order progress (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) is computed deterministically from elapsed seconds since placement and persisted on read.
- **Flexible dataset importer (`importDataset.ts`):** Accepts official JSON or CSV files, preserves original string IDs, flags missing allergens honestly as unverified, and never injects synthetic data into production.
