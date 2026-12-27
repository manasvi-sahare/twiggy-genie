import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const restaurantSchema = z.strictObject({
  id: z.string().regex(/^R\d{3}$/),
  name: z.string().min(1),
  city: z.string().min(1),
  cuisine: z.string().min(1),
  description: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating: z.number(),
  open_hours: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/),
  is_open: z.boolean(),
  price_band: z.int().min(1).max(4),
});

const dishSchema = z.strictObject({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: z.string(),
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.int().min(0).max(5),
  allergens: z.array(z.string().min(1)),
  price: z
    .number()
    .nonnegative()
    .refine((p) => Math.abs(p * 100 - Math.round(p * 100)) < 1e-6, "more than 2 decimals"),
  prep_minutes: z.int().nonnegative(),
  rating: z.number(),
});

const load = <T>(file: string, schema: z.ZodType<T>): T[] =>
  z.array(schema).parse(JSON.parse(readFileSync(`data/raw/${file}`, "utf8").replace(/^\uFEFF/, "")));

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(`Seed validation failed: ${message}`);
}

const db = new PrismaClient();

async function main(): Promise<void> {
  const restaurants = load("restaurants.json", restaurantSchema);
  const dishes = load("dishes.json", dishSchema);

  check(restaurants.length === 120, `expected 120 restaurants, got ${restaurants.length}`);
  check(dishes.length === 3000, `expected 3000 dishes, got ${dishes.length}`);
  check(new Set(restaurants.map((r) => r.id)).size === 120, "duplicate restaurant id");
  check(new Set(dishes.map((d) => d.id)).size === 3000, "duplicate dish id");

  const counts = new Map(restaurants.map((r) => [r.id, 0]));
  for (const d of dishes) {
    const n = counts.get(d.restaurant_id);
    check(n !== undefined, `${d.id} has unmatched restaurant ${d.restaurant_id}`);
    counts.set(d.restaurant_id, (n ?? 0) + 1);
  }
  for (const [id, n] of counts) check(n === 25, `${id} has ${n} dishes, expected 25`);

  await db.$transaction(
    async (tx) => {
      for (const { id, lat, lng, open_hours, is_open, price_band, ...r } of restaurants) {
        const data = {
          ...r,
          latitude: lat,
          longitude: lng,
          openHours: open_hours,
          isOpen: is_open,
          priceBand: price_band,
        };
        await tx.restaurant.upsert({ where: { id }, create: { id, ...data }, update: data });
      }
      for (const d of dishes) {
        const data = {
          restaurantId: d.restaurant_id,
          name: d.name,
          vegType: d.veg_type,
          jainFriendly: d.jain_friendly,
          spiceLevel: d.spice_level,
          pricePaise: Math.round(d.price * 100),
          prepMinutes: d.prep_minutes,
          rating: d.rating,
        };
        await tx.dish.upsert({ where: { id: d.id }, create: { id: d.id, ...data }, update: data });
      }
      await tx.dishAllergen.deleteMany(); // rebuilt from the dataset
      await tx.dishAllergen.createMany({
        data: dishes.flatMap((d) => [...new Set(d.allergens)].map((allergen) => ({ dishId: d.id, allergen }))),
      });
    },
    { timeout: 120_000 },
  );

  console.log(
    `Seeded: ${await db.restaurant.count()} restaurants, ${await db.dish.count()} dishes, ` +
      `${await db.dishAllergen.count()} dish allergens`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
