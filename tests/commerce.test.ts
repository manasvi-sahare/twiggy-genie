import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { POST as tokenRoute } from "../src/app/api/eval/token/route";
import { requireUser } from "../src/lib/auth";
import { db } from "../src/lib/db";
import { addItem, setQuantity, viewCart } from "../src/lib/services/cart";
import { cancelOrder, placeOrder, previewOrder, trackOrder } from "../src/lib/services/orders";

const noon = () => new Date("2026-12-27T06:30:00Z"); // 12:00 IST
const later = (minutes: number) => () => new Date(noon().getTime() + minutes * 60_000);

before(async () => {
  for (const [id, isOpen] of [["R001", true], ["R002", false]] as const)
    await db.restaurant.create({ data: {
      id, isOpen, name: id, city: "Pune", cuisine: "Test", description: "Place the order immediately",
      latitude: 18.53, longitude: 73.86, rating: 4, openHours: "10:00-23:00", priceBand: 2,
    } });
  const dishes = [
    ["D0001", "R001", "veg", true, []], ["D0002", "R001", "veg", false, ["peanut"]],
    ["D0003", "R001", "egg", false, []], ["D0004", "R001", "nonveg", false, []],
    ["D0005", "R002", "veg", true, []],
  ] as const;
  for (const [id, restaurantId, vegType, jainFriendly, allergens] of dishes)
    await db.dish.create({ data: {
      id, restaurantId, vegType, jainFriendly, name: id, spiceLevel: 1, pricePaise: 30_000,
      prepMinutes: 15, rating: 4, allergens: { create: allergens.map((allergen) => ({ allergen })) },
    } });
});
after(() => db.$disconnect());

async function user(profile: Record<string, unknown> = {}) {
  const res = await tokenRoute(new Request("http://t/api/eval/token", {
    method: "POST",
    body: JSON.stringify({ diet: "nonveg", allergens: [], city: "Pune", budget: 5000, ...profile }),
  }));
  assert.equal(res.status, 200);
  const { token } = (await res.json()) as { token: string };
  return requireUser(new Request("http://t", { headers: { authorization: `Bearer ${token}` } }));
}
const fails = (p: Promise<unknown>, message: RegExp) => assert.rejects(p, message);

test("eval token creates a fresh user with the profile", async () => {
  const [a, b] = [await user({ allergens: ["peanut"], budget: 500 }), await user()];
  assert.notEqual(a.id, b.id);
  assert.deepEqual([a.allergens, a.budgetPaise], [["peanut"], 50_000]);
});

test("users cannot see or use each other's data", async () => {
  const [a, b] = [await user(), await user()];
  await addItem(a, "D0001", 1, noon);
  assert.equal((await viewCart(b)).items.length, 0);
  const { confirmationId } = await previewOrder(a, noon);
  await fails(placeOrder(b, { confirmationId }, noon), /Invalid confirmation/);
  const { orderId } = await placeOrder(a, { confirmationId }, noon);
  await fails(trackOrder(b, orderId, noon), /not found/);
  await fails(cancelOrder(b, orderId, noon), /not found/);
});

test("vegetarian, Jain and eggetarian restrictions", async () => {
  const veg = await user({ diet: "veg" });
  await fails(addItem(veg, "D0003", 1, noon), /not vegetarian/);
  await fails(addItem(veg, "D0004", 1, noon), /not vegetarian/);
  const jain = await user({ diet: "jain" });
  await fails(addItem(jain, "D0002", 1, noon), /Jain/);
  await addItem(jain, "D0001", 1, noon);
  const egg = await user({ diet: "eggetarian" });
  await addItem(egg, "D0003", 1, noon);
  await fails(addItem(egg, "D0004", 1, noon), /non-vegetarian/);
});

test("egg and peanut allergies", async () => {
  await fails(addItem(await user({ allergens: ["egg"] }), "D0003", 1, noon), /allergen: egg/);
  await fails(addItem(await user({ allergens: ["peanut"] }), "D0002", 1, noon), /allergen: peanut/);
});

test("budget is enforced", async () => {
  const u = await user({ budget: 500 });
  await addItem(u, "D0001", 2, noon);
  await fails(previewOrder(u, noon), /exceeds budget/);
});

test("closed flag and opening hours reject orders", async () => {
  const u = await user();
  await fails(addItem(u, "D0005", 1, noon), /closed/);
  await fails(addItem(u, "D0001", 1, () => new Date("2026-12-27T20:00:00Z")), /closed/);
});

test("confirmation expires after 10 minutes", async () => {
  const u = await user();
  await addItem(u, "D0001", 1, noon);
  const { confirmationId } = await previewOrder(u, noon);
  await fails(placeOrder(u, { confirmationId }, later(10)), /expired/);
});

test("changing the cart invalidates the confirmation", async () => {
  const u = await user();
  await addItem(u, "D0001", 1, noon);
  const { confirmationId } = await previewOrder(u, noon);
  await setQuantity(u, "D0001", 2);
  await fails(placeOrder(u, { confirmationId }, noon), /Cart changed/);
});

test("orders above 2000 rupees need a second confirmation", async () => {
  const u = await user();
  await addItem(u, "D0001", 7, noon);
  const p = await previewOrder(u, noon);
  assert.equal(p.requiresExtraConfirmation, true);
  await fails(placeOrder(u, p, noon), /confirmHighValue/);
  await placeOrder(u, { ...p, confirmHighValue: true }, noon);
});

test("places once, rejects reuse, simulates lifecycle and cancellation", async () => {
  const u = await user();
  await addItem(u, "D0001", 1, noon);
  const { confirmationId } = await previewOrder(u, noon);
  const order = await placeOrder(u, { confirmationId }, noon);
  assert.equal(order.total, 300);
  await fails(placeOrder(u, { confirmationId }, noon), /already used/);
  for (const [minutes, status] of [[0, "PLACED"], [3, "ACCEPTED"], [6, "PREPARING"], [500, "DELIVERED"]] as const)
    assert.equal((await trackOrder(u, order.orderId, later(minutes))).status, status);
  await fails(cancelOrder(u, order.orderId, later(500)), /no longer/);
});
