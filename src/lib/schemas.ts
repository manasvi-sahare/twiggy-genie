import { z } from "zod";
import { CITY_CENTRES } from "./cities";

const city = z.enum(Object.keys(CITY_CENTRES) as [keyof typeof CITY_CENTRES, ...(keyof typeof CITY_CENTRES)[]]);
const diet = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
const allergens = z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20);
const budget = z.number().positive().max(1_000_000); // rupees
const email = z.string().trim().toLowerCase().pipe(z.email());
const quantity = z.int().min(1).max(50);

export const evalTokenSchema = z.strictObject({ diet, allergens, city, budget });
export const signupSchema = z.strictObject({
  email,
  password: z.string().min(8).max(128),
  diet,
  city,
  allergens: allergens.default([]),
  budget: budget.optional(),
  address: z.string().trim().max(300).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
}).refine((v) => (v.latitude === undefined) === (v.longitude === undefined), "latitude and longitude go together");
export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(128) });
export const searchSchema = z.strictObject({
  city: city.optional(),
  cuisine: z.string().max(40).optional(),
  vegOnly: z.enum(["true", "false"]).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxEta: z.coerce.number().positive().optional(),
});
export const addItemSchema = z.strictObject({ dishId: z.string().regex(/^D\d{4}$/), quantity });
export const quantitySchema = z.strictObject({ quantity });
export const placeSchema = z.strictObject({
  confirmationId: z.string().min(1).max(100),
  confirm: z.literal(true),
  confirmHighValue: z.boolean().optional(),
});
