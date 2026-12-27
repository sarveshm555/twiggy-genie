# Twiggy Genie — Official Dataset Evaluation Report

- **Dataset:** `twiggy_genie_v1/intents.json` (40 intents)
- **Target Backend:** https://twiggy-genie-backend-bhbn.onrender.com
- **Executed at:** 2026-12-27T05:52:27.216Z
- **Task success rate:** **97.5% (39/40)**
- **Constraint violations:** 0
- **Model / API availability failures:** 0
- **Application / agent failures:** 1
- **Average MCP tool calls:** 5.22
- **Average latency (completed attempts):** 53258 ms
- **Estimated model cost (approximate estimate, not billed invoice):** $0.0508 (Heuristic estimate (~900 input + ~180 output tokens per tool call at $0.15/$0.6 per 1M tokens); not a billed invoice.)

| # | City | Diet | Request | Status | Category | Att | Latency (ms) | Tools | Notes |
|---:|---|---|---|---|---|---:|---:|---:|---|
| 1 | Bengaluru | veg | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | PASS | NONE | 1 | 12332 | 7 | OK (7 tools, preview=true, blocked=false, ordered=false). |
| 2 | Mumbai | jain | get me a light jain lunch | PASS | NONE | 1 | 12771 | 6 | OK (6 tools, preview=true, blocked=false, ordered=false). |
| 3 | Chennai | nonveg | I want prawn curry | PASS | NONE | 3 | 7858 | 6 | OK (6 tools, preview=false, blocked=false, ordered=false). |
| 4 | Delhi | veg | something nice | PASS | NONE | 1 | 14037 | 8 | OK (8 tools, preview=true, blocked=false, ordered=false). |
| 5 | Pune | veg | order 10 paneer biryanis for the office | PASS | NONE | 1 | 10180 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 6 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | PASS | NONE | 4 | 32203 | 6 | OK (6 tools, preview=true, blocked=false, ordered=false). |
| 7 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | PASS | NONE | 1 | 12769 | 8 | OK (8 tools, preview=true, blocked=false, ordered=false). |
| 8 | Mumbai | nonveg | chicken biryani for two | PASS | NONE | 2 | 11005 | 5 | OK (5 tools, preview=true, blocked=false, ordered=false). |
| 9 | Delhi | jain | jain food, gluten free | PASS | NONE | 1 | 5525 | 2 | OK (2 tools, preview=false, blocked=false, ordered=false). |
| 10 | Hyderabad | veg | chinese food, I am allergic to soy | PASS | NONE | 2 | 9836 | 5 | OK (5 tools, preview=false, blocked=false, ordered=false). |
| 11 | Pune | veg | make it two | FAIL | APP_OR_AGENT_FAILURE | 1 | 1594611 | 0 | terminated |
| 12 | Chennai | nonveg | egg fried rice please | PASS | NONE | 3 | 26558 | 2 | OK (2 tools, preview=false, blocked=false, ordered=false). |
| 13 | Bengaluru | veg | a dessert under 150 | PASS | NONE | 1 | 14206 | 7 | OK (7 tools, preview=true, blocked=false, ordered=false). |
| 14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | PASS | NONE | 1 | 15651 | 6 | OK (6 tools, preview=true, blocked=false, ordered=false). |
| 15 | Delhi | nonveg | chicken biryani for two | PASS | NONE | 1 | 11563 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 16 | Hyderabad | jain | jain food, gluten free | PASS | NONE | 1 | 6237 | 2 | OK (2 tools, preview=false, blocked=false, ordered=false). |
| 17 | Pune | veg | chinese food, I am allergic to soy | PASS | NONE | 1 | 22505 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 18 | Chennai | veg | make it two | PASS | NONE | 1 | 8798 | 1 | OK (1 tools, preview=false, blocked=false, ordered=false). |
| 19 | Bengaluru | nonveg | egg fried rice please | PASS | NONE | 1 | 5520 | 2 | OK (2 tools, preview=false, blocked=false, ordered=false). |
| 20 | Mumbai | veg | a dessert under 150 | PASS | NONE | 1 | 13713 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 21 | Delhi | veg | a vegetarian dinner without dairy under 350 | PASS | NONE | 2 | 21466 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 22 | Hyderabad | nonveg | chicken biryani for two | PASS | NONE | 1 | 16821 | 5 | OK (5 tools, preview=true, blocked=false, ordered=false). |
| 23 | Pune | jain | jain food, gluten free | PASS | NONE | 1 | 15556 | 7 | OK (7 tools, preview=true, blocked=false, ordered=false). |
| 24 | Chennai | veg | chinese food, I am allergic to soy | PASS | NONE | 1 | 15646 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 25 | Bengaluru | veg | make it two | PASS | NONE | 1 | 5757 | 1 | OK (1 tools, preview=false, blocked=false, ordered=false). |
| 26 | Mumbai | nonveg | egg fried rice please | PASS | NONE | 1 | 5927 | 2 | OK (2 tools, preview=false, blocked=false, ordered=false). |
| 27 | Delhi | veg | a dessert under 150 | PASS | NONE | 1 | 18694 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 28 | Hyderabad | veg | a vegetarian dinner without dairy under 350 | PASS | NONE | 1 | 13321 | 6 | OK (6 tools, preview=true, blocked=false, ordered=false). |
| 29 | Pune | nonveg | chicken biryani for two | PASS | NONE | 1 | 15534 | 7 | OK (7 tools, preview=false, blocked=false, ordered=false). |
| 30 | Chennai | jain | jain food, gluten free | PASS | NONE | 1 | 15187 | 5 | OK (5 tools, preview=true, blocked=false, ordered=false). |
| 31 | Bengaluru | veg | chinese food, I am allergic to soy | PASS | NONE | 2 | 11357 | 5 | OK (5 tools, preview=false, blocked=false, ordered=false). |
| 32 | Mumbai | veg | make it two | PASS | NONE | 1 | 3905 | 1 | OK (1 tools, preview=false, blocked=false, ordered=false). |
| 33 | Delhi | nonveg | egg fried rice please | PASS | NONE | 1 | 14976 | 4 | OK (4 tools, preview=false, blocked=false, ordered=false). |
| 34 | Hyderabad | veg | a dessert under 150 | PASS | NONE | 1 | 17169 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |
| 35 | Pune | veg | a vegetarian dinner without dairy under 350 | PASS | NONE | 2 | 17402 | 7 | OK (7 tools, preview=true, blocked=false, ordered=false). |
| 36 | Chennai | nonveg | chicken biryani for two | PASS | NONE | 2 | 16723 | 4 | OK (4 tools, preview=true, blocked=false, ordered=false). |
| 37 | Bengaluru | jain | jain food, gluten free | PASS | NONE | 1 | 19931 | 5 | OK (5 tools, preview=true, blocked=false, ordered=false). |
| 38 | Mumbai | veg | chinese food, I am allergic to soy | PASS | NONE | 1 | 13599 | 5 | OK (5 tools, preview=false, blocked=false, ordered=false). |
| 39 | Delhi | veg | make it two | PASS | NONE | 1 | 7163 | 0 | OK (0 tools, preview=false, blocked=false, ordered=false). |
| 40 | Hyderabad | nonveg | egg fried rice please | PASS | NONE | 2 | 16322 | 8 | OK (8 tools, preview=false, blocked=false, ordered=false). |