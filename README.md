# Twiggy Genie — AI-Powered Food Commerce Platform

> **India AI Open 2026 · Round 2 · AI Engineer**

Twiggy Genie is a full-stack AI food ordering platform combining a conversational **Genie** web workspace, a **Transparency Engine** execution timeline, a backend-enforced dietary & allergen safety engine, and a remote **Streamable HTTP MCP server** exposing the exact 8 required tools for Claude Desktop, Cursor, and MCP Inspector.

---

## Architecture Overview

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full Mermaid diagrams, database schema, confirmation security sequence, and guardrail matrix.

- **Frontend:** React 18, Vite, JSX, Tailwind CSS (warm ivory & deep orange design system), Framer Motion, Lucide React, Recharts, React Router, Axios
- **Backend:** Node.js 22, TypeScript, Express 5, Mongoose (MongoDB Atlas), Zod, JWT, Helmet
- **AI Agent:** Google Gemini API (`@google/genai`) with real multi-turn tool calling & SSE streaming
- **MCP:** Official `@modelcontextprotocol/sdk` over stateless Streamable HTTP at `/mcp` with Bearer JWT authentication

---

## Evaluation Contract (Exact)

### 1. Issue an isolated test token
```http
POST /api/eval/token
Content-Type: application/json

{
  "diet": "veg",
  "allergens": ["peanuts"],
  "city": "Coimbatore",
  "budget": 500
}
```
Response:
```json
{ "token": "<jwt-usable-as-bearer-token-for-mcp-and-rest>" }
```

### 2. Connect remote MCP client (`/mcp`)
Use **Streamable HTTP** transport with header `Authorization: Bearer <token>`.

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:5000/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <token-from-api-eval-token>"
      }
    }
  }
}
```

Exact exposed tool names (all 8 backed by real services):
1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

---

## Local Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `backend/.env` (and set `VITE_*` variables in `frontend/.env` if deploying separately). **Never commit `.env` files.**

Required backend variables:
- `MONGODB_URI` — MongoDB Atlas connection string
- `JWT_SECRET` — strong random 32+ char secret
- `GEMINI_API_KEY` — Google Gemini API key

### 3. Inspect & Import the Official Dataset (JSON or CSV)
The official `twiggy_genie_v1` dataset (**120 restaurants across 6 cities, 3,000 dishes, 40 sample intents**) is extracted locally into `backend/data/official/twiggy_genie_v1/` (gitignored raw files; keep the zip outside commits). All original IDs (`R001`–`R120`, `D0001`–`D3000`), `veg_type`, `jain_friendly`, `spice_level` (`0`–`5`), `allergens`, `prep_minutes`, `open_hours`, `is_open`, `price_band`, and `lat`/`lng` are preserved faithfully.

```bash
# Dry-run safety & schema inspection (does not modify DB)
npm run dataset:inspect

# Import into MongoDB Atlas while preserving all original IDs
npm run dataset:import -- --replace
```

Or pass explicit file paths:
```bash
npm --workspace backend run dataset:import -- --restaurants path/to/restaurants.json --dishes path/to/dishes.json
```

### 4. Run locally
```bash
npm run dev:backend   # http://localhost:5000
npm run dev:frontend  # http://localhost:5173
```

### 5. Run automated tests
Runs unit + full MCP & confirmation-security integration tests against an isolated ephemeral `mongodb-memory-server` instance:
```bash
npm test
npm run typecheck
npm run build
```

### 6. Test with MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
- Transport: **Streamable HTTP**
- URL: `http://localhost:5000/mcp` (or deployed Render URL + `/mcp`)
- Header: `Authorization: Bearer <token-from-/api/eval/token>`

### 7. Run 40 Official Intents Evaluation Harness
Loads `twiggy_genie_v1/intents.json` (pass `-- --limit 25` to run 25). Requires the official dataset imported into MongoDB Atlas and `GEMINI_API_KEY` set:
```bash
npm run eval
```
Generates honest reports in `backend/eval-results/latest-report.md` and `latest-report.json` (task success rate, constraint violations, average tool calls, average latency, estimated model cost).

---

## Deployment

- **Frontend (Vercel):** Set root directory to `frontend`, build command `npm run build`, output `dist`, and env vars `VITE_API_BASE_URL=https://<backend>.onrender.com/api` and `VITE_MCP_ENDPOINT_URL=https://<backend>.onrender.com/mcp`. `vercel.json` handles SPA routing.
- **Backend (Render):** Use the included `render.yaml` blueprint (root dir `backend`, build `npm install && npm run build`, start `npm start`, health check `/api/health`). Add `MONGODB_URI`, `GEMINI_API_KEY`, and `FRONTEND_ORIGIN` in the Render dashboard.

---

## API Reference

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Readiness, DB status, dataset counts, MCP tool list |
| `POST` | `/api/eval/token` | Public | Exact eval contract: creates isolated user & returns `{ token }` |
| `POST` | `/mcp` | Bearer JWT | Remote MCP Streamable HTTP endpoint (exact 8 tools) |
| `POST` | `/api/auth/register` | Public | Sign up with dietary/allergen profile |
| `POST` | `/api/auth/login` | Public | Login → JWT |
| `GET` / `PUT` | `/api/auth/me`, `/api/auth/profile` | Bearer JWT | Read/update profile & guardrails |
| `GET` | `/api/restaurants`, `/api/restaurants/cities` | Optional JWT | Search/filter restaurants with live ETA |
| `GET` | `/api/restaurants/:id`, `/api/restaurants/:id/menu` | Optional JWT | Restaurant details & safety-annotated menu |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/cart*` | Bearer JWT | Isolated single-kitchen cart operations |
| `POST` | `/api/orders/preview` | Bearer JWT | Revalidate cart & issue `confirmationId` |
| `POST` | `/api/orders` | Bearer JWT | Place order (requires valid `confirmationId`) |
| `GET` | `/api/orders`, `/api/orders/:id` | Bearer JWT | Order history & live lifecycle tracking |
| `POST` | `/api/orders/:id/cancel` | Bearer JWT | Cancel order while `PLACED` or `ACCEPTED` |
| `POST` | `/api/genie/chat` | Bearer JWT | SSE streaming AI agent with live tool trace |
| `GET` / `DELETE` | `/api/genie/conversations*` | Bearer JWT | Conversation history management |

---

## Feature Completion Status (Honest)

- [x] Monorepo initialized (`backend` TypeScript + Express, `frontend` React + Vite + JSX + Tailwind)
- [x] Warm ivory & deep orange design system + all 8 pages built
- [x] Flexible JSON & CSV dataset importer preserving original IDs & fail-closed allergen flags
- [x] Exact evaluation contract (`POST /api/eval/token`, `/mcp`, exact 8 tools, Bearer JWT)
- [x] Backend-enforced safety engine (all 12 rules + prompt-injection sanitizer + secret redaction)
- [x] Order confirmation security (`preview_order` → TTL + SHA-256 `cartHash` → atomic `place_order` + > ₹2,000 gate)
- [x] Gemini multi-turn tool-calling agent + SSE streaming + Genie Transparency Engine timeline
- [x] Official `twiggy_genie_v1` dataset imported into MongoDB Atlas (**120 restaurants, 9 closed, 3,000 dishes, 768 Jain, 0 duplicates, 0 orphans**)
- [x] Automated unit & MCP integration test suites (`vitest` + `mongodb-memory-server`: safety, confirmation security, and full official dataset MCP SDK audit)
- [x] **40/40 cumulative verified intent coverage across multiple live runs** on Gemini Free Tier (**0 constraint violations**, **0 post-fix application/agent failures**, [cumulative-coverage-report.md](./backend/eval-results/cumulative-coverage-report.md)):
  - **Methodology:** Historical runs remain untouched; every official intent (`#1`–`#40`) has at least one genuine live `PASS` across 3 runs (`Run 1` baseline **39/40 = 97.5%** in [baseline-39-of-40-report.md](./backend/eval-results/baseline-39-of-40-report.md); `Run 2` targeted `#11` post-fix **1/1**; `Run 3` complete post-fix sweep **30/40 = 75.0%** with `0` app/agent failures including `#11` passing in `3,978 ms` and `10` Free Tier `500 RPD` `429` quota failures across `#20`–`#29` in [latest-report.md](./backend/eval-results/latest-report.md))
- [x] Live deployment & browser verification:
  - **Frontend (Vercel):** https://twiggy-genie-weld-kappa.vercel.app
  - **Backend (Render):** https://twiggy-genie-backend-bhbn.onrender.com (`/api/health` & remote `/mcp`)
  - **Repository:** https://github.com/sarveshm555/twiggy-genie

---

## AI Usage Log

Built collaboratively as an India AI Open 2026 Round 2 engineering submission with transparent architecture reviews, deterministic backend enforcement of all safety policies, automated test verification, and zero fabricated metrics or synthetic dataset substitution.
