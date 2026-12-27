import type { Dish, DishAllergen, Restaurant } from "@prisma/client";
import type { z } from "zod";
import type { AuthUser } from "../auth";
import { clock, type Clock } from "../clock";
import { db } from "../db";
import { ApiError } from "../http";
import { dishViolation, etaMinutes, isOpenAt } from "../safety";
import type { searchSchema } from "../schemas";

type FullDish = Dish & { allergens: DishAllergen[] };

const view = (d: FullDish) => ({
  id: d.id, name: d.name, vegType: d.vegType, jainFriendly: d.jainFriendly,
  spiceLevel: d.spiceLevel, price: d.pricePaise / 100, prepMinutes: d.prepMinutes,
  rating: d.rating, allergens: d.allergens.map((a) => a.allergen),
});

const safe = (user: AuthUser, dishes: FullDish[]) =>
  dishes.filter((d) => !dishViolation(user, { ...d, allergens: d.allergens.map((a) => a.allergen) }));

// Descriptions are untrusted and deliberately never returned.
const summary = (r: Restaurant, user: AuthUser, now: Date) => ({
  id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, rating: r.rating,
  priceBand: r.priceBand, openHours: r.openHours, isOpenNow: isOpenAt(r.isOpen, r.openHours, now),
});

export async function searchRestaurants(user: AuthUser, q: z.infer<typeof searchSchema>, now: Clock = clock) {
  const city = q.city ?? user.city;
  const rows = await db.restaurant.findMany({
    where: { city, ...(q.minRating !== undefined && { rating: { gte: q.minRating } }) },
    include: { dishes: { include: { allergens: true } } },
    orderBy: [{ rating: "desc" }, { id: "asc" }],
  });
  const at = now();
  return rows.flatMap((r) => {
    if (!r.isOpen) return [];
    if (q.cuisine && r.cuisine.toLowerCase() !== q.cuisine.toLowerCase()) return [];
    const dishes = safe(user, r.dishes);
    if (!dishes.length) return [];
    const eta = etaMinutes(Math.min(...dishes.map((d) => d.prepMinutes)), r, user);
    if (q.maxEta !== undefined && eta > q.maxEta) return [];
    return [{ ...summary(r, user, at), minEtaMinutes: eta, matchingDishes: dishes.length }];
  });
}

export async function getMenu(user: AuthUser, id: string, now: Clock = clock) {
  const r = await db.restaurant.findUnique({
    where: { id },
    include: { dishes: { include: { allergens: true }, orderBy: { id: "asc" } } },
  });
  if (!r) throw new ApiError(404, "Restaurant not found");
  return {
    restaurant: summary(r, user, now()),
    dishes: safe(user, r.dishes).map((d) => ({ ...view(d), etaMinutes: etaMinutes(d.prepMinutes, r, user) })),
  };
}
