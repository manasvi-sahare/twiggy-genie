import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { db } from "./db";
import { ApiError } from "./http";

const secret = (): Uint8Array => {
  const value = process.env.JWT_SECRET ?? "";
  if (value.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
};

const derive = (password: string, salt: string): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const signToken = (userId: string): Promise<string> =>
  new SignJWT().setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setIssuedAt().setExpirationTime("24h").sign(secret());

/** Shared by the REST routes and, later, the MCP server. */
export async function requireUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new ApiError(401, "Bearer token required");
  const key = secret();
  const id = await jwtVerify(token, key, { algorithms: ["HS256"] })
    .then((r) => r.payload.sub)
    .catch(() => undefined);
  const user = id ? await db.user.findUnique({ where: { id }, include: { allergens: true } }) : null;
  if (!user) throw new ApiError(401, "Invalid or expired token");
  const { passwordHash: _hidden, allergens, ...profile } = user;
  return { ...profile, allergens: allergens.map((a) => a.allergen) };
}

export type AuthUser = Awaited<ReturnType<typeof requireUser>>;
