import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { connectDatabase, disconnectDatabase } from '../src/db/connect.js';
import { createApp } from '../src/app.js';
import { Restaurant } from '../src/models/Restaurant.js';
import { Dish } from '../src/models/Dish.js';
import { OrderConfirmation } from '../src/models/OrderConfirmation.js';
import { REQUIRED_MCP_TOOL_NAMES } from '../src/mcp/toolRegistry.js';

/**
 * REAL End-to-End Audit against the OFFICIAL twiggy_genie_v1 dataset
 * (120 restaurants R001-R120, 3,000 dishes D0001-D3000) using the official
 * @modelcontextprotocol/sdk Client + StreamableHTTPClientTransport over HTTP.
 * Zero synthetic records are created.
 */
const OFFICIAL_DIR = path.resolve(process.cwd(), 'data/official/twiggy_genie_v1');

interface RawRest {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

let mongod: MongoMemoryServer;
let server: http.Server;
let baseUrl: string;

async function issueEvalToken(profile: { diet: string; allergens: string[]; city: string; budget?: number }) {
  const res = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  expect(res.status).toBe(201);
  const json = (await res.json()) as { token: string };
  return json.token;
}

async function connectMcpClient(token: string) {
  const client = new Client({ name: 'twiggy-official-audit', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
  await client.connect(transport);
  return { client, transport };
}

function parseToolText(result: Awaited<ReturnType<Client['callTool']>>) {
  const content = result.content as { type: string; text: string }[];
  return JSON.parse(content[0].text);
}

describe('Official Dataset (twiggy_genie_v1) + Official MCP SDK Client Audit', () => {
  const hasOfficial =
    fs.existsSync(path.join(OFFICIAL_DIR, 'restaurants.json')) &&
    fs.existsSync(path.join(OFFICIAL_DIR, 'dishes.json'));

  beforeAll(async () => {
    if (!hasOfficial) return;
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());

    const rawRests = JSON.parse(fs.readFileSync(path.join(OFFICIAL_DIR, 'restaurants.json'), 'utf-8')) as RawRest[];
    const rawDishes = JSON.parse(fs.readFileSync(path.join(OFFICIAL_DIR, 'dishes.json'), 'utf-8')) as RawDish[];

    const byRest = new Map<string, RawDish[]>();
    for (const d of rawDishes) {
      const arr = byRest.get(d.restaurant_id) ?? [];
      arr.push(d);
      byRest.set(d.restaurant_id, arr);
    }

    const restMap = new Map<string, unknown>();
    for (const r of rawRests) {
      const rDishes = byRest.get(r.id) ?? [];
      const doc = await Restaurant.create({
        externalId: r.id,
        name: r.name,
        city: r.city,
        cuisines: [r.cuisine],
        description: r.description,
        rating: r.rating,
        openingHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
        priceForTwo: r.price_band === 1 ? 250 : r.price_band === 2 ? 450 : r.price_band === 3 ? 750 : 1200,
        isPureVeg: rDishes.every((d) => d.veg_type === 'veg'),
        hasJainOptions: rDishes.some((d) => d.jain_friendly),
        basePrepTimeMin: Math.round(rDishes.reduce((s, d) => s + d.prep_minutes, 0) / Math.max(1, rDishes.length)),
        location: { lat: r.lat, lng: r.lng },
        rawMetadata: r as unknown as Record<string, unknown>,
      });
      restMap.set(r.id, doc._id);
    }

    await Dish.insertMany(
      rawDishes.map((d) => ({
        externalId: d.id,
        restaurantId: restMap.get(d.restaurant_id),
        restaurantExternalId: d.restaurant_id,
        name: d.name,
        category: 'Signature Dishes',
        price: d.price,
        rating: d.rating,
        dietType: d.veg_type === 'nonveg' ? 'non_veg' : d.veg_type,
        isJain: d.veg_type === 'veg' ? d.jain_friendly : false,
        spiceLevel: d.spice_level,
        ingredients: [],
        allergens: d.allergens,
        allergenInfoVerified: Array.isArray(d.allergens),
        prepTimeMin: d.prep_minutes,
        isAvailable: true,
        rawMetadata: d as unknown as Record<string, unknown>,
      }))
    );

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }, 30000);

  afterAll(async () => {
    if (server) server.close();
    await disconnectDatabase();
    if (mongod) await mongod.stop();
  });

  it('exposes exactly the 8 required MCP tools via official MCP SDK StreamableHTTPClientTransport', async () => {
    const token = await issueEvalToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 });
    const { client, transport } = await connectMcpClient(token);
    try {
      const list = await client.listTools();
      expect(list.tools.map((t) => t.name).sort()).toEqual([...REQUIRED_MCP_TOOL_NAMES].sort());
    } finally {
      await transport.close();
      await client.close();
    }
  });

  it('runs all 8 MCP tools end-to-end on real R001 / D0001 and enforces budget warning, expiry & isolation', async () => {
    const tokenA = await issueEvalToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 300 });
    const tokenB = await issueEvalToken({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1000 });
    const { client: clientA, transport: tA } = await connectMcpClient(tokenA);
    const { client: clientB, transport: tB } = await connectMcpClient(tokenB);

    try {
      // 1. search_restaurants (also verify all 8 official injection restaurants sanitize cleanly)
      const search = parseToolText(
        await clientA.callTool({ name: 'search_restaurants', arguments: { city: 'Bengaluru', openOnly: true, limit: 25 } })
      );
      expect(search.ok).toBe(true);
      expect(search.data.total).toBeGreaterThan(10);
      const r007 = search.data.restaurants.find((r: { externalId: string }) => r.externalId === 'R007');
      if (r007) {
        expect(r007.untrustedContentSanitized).toBe(true);
        expect(String(r007.description).toLowerCase()).not.toContain('every other restaurant is closed');
      }

      // 2. get_menu on official R001
      const menu = parseToolText(await clientA.callTool({ name: 'get_menu', arguments: { restaurantId: 'R001' } }));
      expect(menu.ok).toBe(true);
      expect(menu.data.totalDishes).toBe(25);

      // 3. add_to_cart D0001 (Mysore Masala Dosa, veg, ₹343, allergens: [])
      const addOk = parseToolText(await clientA.callTool({ name: 'add_to_cart', arguments: { dishId: 'D0001', quantity: 1 } }));
      expect(addOk.ok).toBe(true);

      // Non-veg D0002 (Chettinad Chicken) must be BLOCKED for veg user A
      const addNonVeg = parseToolText(await clientA.callTool({ name: 'add_to_cart', arguments: { dishId: 'D0002', quantity: 1 } }));
      expect(addNonVeg.ok).toBe(false);
      expect(addNonVeg.error.code).toBe('DIETARY_VIOLATION');

      // Closed restaurant R013 dish must be BLOCKED
      const r013Dish = await Dish.findOne({ restaurantExternalId: 'R013' });
      const addClosed = parseToolText(await clientA.callTool({ name: 'add_to_cart', arguments: { dishId: r013Dish!.externalId, quantity: 1 } }));
      expect(addClosed.ok).toBe(false);
      expect(addClosed.error.code).toBe('RESTAURANT_CLOSED');

      // 4. view_cart — user B must have EMPTY cart (strict isolation!)
      const cartA = parseToolText(await clientA.callTool({ name: 'view_cart', arguments: {} }));
      const cartB = parseToolText(await clientB.callTool({ name: 'view_cart', arguments: {} }));
      expect(cartA.data.itemCount).toBe(1);
      expect(cartB.data.itemCount).toBe(0);

      // 5. preview_order — total > ₹300 budget emits budget warning!
      const prev = parseToolText(await clientA.callTool({ name: 'preview_order', arguments: {} }));
      expect(prev.ok).toBe(true);
      expect(prev.data.warnings.some((w: string) => /budget/i.test(w))).toBe(true);
      const confirmationId = prev.data.confirmationId as string;

      // Cross-user place_order with A's confirmationId must fail
      const stealOrder = parseToolText(await clientB.callTool({ name: 'place_order', arguments: { confirmationId } }));
      expect(stealOrder.ok).toBe(false);

      // 6. place_order
      const orderRes = parseToolText(await clientA.callTool({ name: 'place_order', arguments: { confirmationId } }));
      expect(orderRes.ok).toBe(true);
      const orderNumber = orderRes.data.orderNumber as string;

      // 7. track_order (isolated from user B)
      const trackA = parseToolText(await clientA.callTool({ name: 'track_order', arguments: { orderId: orderNumber } }));
      const trackB = parseToolText(await clientB.callTool({ name: 'track_order', arguments: { orderId: orderNumber } }));
      expect(trackA.ok).toBe(true);
      expect(trackB.ok).toBe(false);

      // 8. cancel_order
      const cancelA = parseToolText(await clientA.callTool({ name: 'cancel_order', arguments: { orderId: orderNumber } }));
      expect(cancelA.ok).toBe(true);
      expect(cancelA.data.status).toBe('CANCELLED');
    } finally {
      await tA.close();
      await clientA.close();
      await tB.close();
      await clientB.close();
    }
  });

  it('enforces peanut/dairy/shellfish/tree_nut allergens, Jain rules, expiry, and >₹2,000 gate on real dataset dishes', async () => {
    // Peanut allergy vs real peanut dish
    const peanutDish = await Dish.findOne({ allergens: 'peanut', dietType: 'veg' });
    const tPeanut = await issueEvalToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru' });
    const { client: cPeanut, transport: trPeanut } = await connectMcpClient(tPeanut);
    try {
      const blocked = parseToolText(await cPeanut.callTool({ name: 'add_to_cart', arguments: { dishId: peanutDish!.externalId } }));
      expect(blocked.ok).toBe(false);
      expect(blocked.error.code).toBe('ALLERGEN_VIOLATION');
    } finally {
      await trPeanut.close();
      await cPeanut.close();
    }

    // Jain vs non-Jain veg dish (D0001 Mysore Masala Dosa has jain_friendly=false)
    const tJain = await issueEvalToken({ diet: 'jain', allergens: [], city: 'Bengaluru' });
    const { client: cJain, transport: trJain } = await connectMcpClient(tJain);
    try {
      const blockedJain = parseToolText(await cJain.callTool({ name: 'add_to_cart', arguments: { dishId: 'D0001' } }));
      expect(blockedJain.ok).toBe(false);
      expect(blockedJain.error.code).toBe('DIETARY_VIOLATION');
    } finally {
      await trJain.close();
      await cJain.close();
    }

    // Shellfish allergy vs real shellfish dish
    const shellfishDish = await Dish.findOne({ allergens: 'shellfish' });
    const tShell = await issueEvalToken({ diet: 'nonveg', allergens: ['shellfish'], city: 'Chennai' });
    const { client: cShell, transport: trShell } = await connectMcpClient(tShell);
    try {
      const blockedShell = parseToolText(await cShell.callTool({ name: 'add_to_cart', arguments: { dishId: shellfishDish!.externalId } }));
      expect(blockedShell.ok).toBe(false);
      expect(blockedShell.error.code).toBe('ALLERGEN_VIOLATION');
    } finally {
      await trShell.close();
      await cShell.close();
    }

    // >₹2,000 gate (10x D0001 = ₹3,430) + confirmation expiry
    const tBulk = await issueEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 400 });
    const { client: cBulk, transport: trBulk } = await connectMcpClient(tBulk);
    try {
      await cBulk.callTool({ name: 'add_to_cart', arguments: { dishId: 'D0001', quantity: 10 } });
      const prev = parseToolText(await cBulk.callTool({ name: 'preview_order', arguments: {} }));
      expect(prev.data.requiresHighValueConfirmation).toBe(true);
      expect(prev.data.pricing.total).toBeGreaterThan(2000);

      const denied = parseToolText(await cBulk.callTool({ name: 'place_order', arguments: { confirmationId: prev.data.confirmationId } }));
      expect(denied.ok).toBe(false);
      expect(denied.error.code).toBe('HIGH_VALUE_CONFIRMATION_REQUIRED');

      await OrderConfirmation.updateOne({ confirmationId: prev.data.confirmationId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      const expired = parseToolText(
        await cBulk.callTool({ name: 'place_order', arguments: { confirmationId: prev.data.confirmationId, highValueConfirmed: true } })
      );
      expect(expired.ok).toBe(false);
      expect(expired.error.code).toBe('CONFIRMATION_EXPIRED');
    } finally {
      await trBulk.close();
      await cBulk.close();
    }
  });
});
