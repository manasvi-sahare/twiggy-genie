import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { hashPassword, signToken, verifyPassword } from "../auth";
import { CITY_CENTRES } from "../cities";
import { db } from "../db";
import { ApiError } from "../http";
import type { evalTokenSchema, loginSchema, signupSchema } from "../schemas";

type Profile = Omit<z.infer<typeof signupSchema>, "email" | "password">;

function create(email: string, passwordHash: string, p: Profile) {
  const centre = CITY_CENTRES[p.city];
  return db.user.create({
    data: {
      email,
      passwordHash,
      diet: p.diet,
      city: p.city,
      address: p.address,
      latitude: p.latitude ?? centre.latitude,
      longitude: p.longitude ?? centre.longitude,
      budgetPaise: p.budget === undefined ? null : Math.round(p.budget * 100),
      allergens: { create: [...new Set(p.allergens)].map((allergen) => ({ allergen })) },
    },
  });
}

export async function signup({ email, password, ...profile }: z.infer<typeof signupSchema>) {
  if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, "Email already registered");
  const user = await create(email, await hashPassword(password), profile);
  return { token: await signToken(user.id) };
}

export async function login({ email, password }: z.infer<typeof loginSchema>) {
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash)))
    throw new ApiError(401, "Wrong email or password");
  return { token: await signToken(user.id) };
}

export async function evalToken(input: z.infer<typeof evalTokenSchema>) {
  // "!" is not a valid hash, so these accounts cannot log in with a password.
  const user = await create(`eval-${randomUUID()}@eval.invalid`, "!", input);
  return { token: await signToken(user.id) };
}
