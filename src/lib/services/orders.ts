import { randomBytes } from "node:crypto";
import type { Order, OrderStatus } from "@prisma/client";
import type { AuthUser } from "../auth";
import { clock, type Clock } from "../clock";
import { db } from "../db";
import { ApiError } from "../http";
import { assertOrderable, describeCart, lines, loadCart, totalPaise, type FullCart } from "./cart";

const HIGH_VALUE_PAISE = 200_000;
const TTL_MS = 10 * 60_000;

function validate(user: AuthUser, cart: FullCart, at: Date): number {
  if (!cart.items.length || !cart.restaurant) throw new ApiError(422, "Cart is empty");
  for (const item of cart.items) assertOrderable(user, item.dish, cart.restaurant, at);
  const total = totalPaise(cart);
  if (user.budgetPaise !== null && total > user.budgetPaise)
    throw new ApiError(422, `Total ₹${total / 100} exceeds budget ₹${user.budgetPaise / 100}`);
  return total;
}

export async function previewOrder(user: AuthUser, now: Clock = clock) {
  const at = now();
  const cart = await loadCart(user.id);
  const total = validate(user, cart, at);
  const confirmation = await db.orderConfirmation.create({
    data: {
      id: randomBytes(32).toString("base64url"),
      userId: user.id,
      cartId: cart.id,
      cartVersion: cart.version,
      snapshot: lines(cart),
      totalPaise: total,
      expiresAt: new Date(at.getTime() + TTL_MS),
    },
  });
  return {
    confirmationId: confirmation.id,
    expiresAt: confirmation.expiresAt,
    cart: describeCart(user, cart),
    requiresExtraConfirmation: total > HIGH_VALUE_PAISE,
    instruction: "Show this cart to the user and get explicit approval before placing the order.",
  };
}

export async function placeOrder(
  user: AuthUser,
  input: { confirmationId: string; confirmHighValue?: boolean },
  now: Clock = clock,
) {
  const at = now();
  return db.$transaction(async (tx) => {
    const c = await tx.orderConfirmation.findFirst({
      where: { id: input.confirmationId, userId: user.id },
    });
    if (!c) throw new ApiError(404, "Invalid confirmation ID");
    if (c.usedAt) throw new ApiError(409, "Confirmation ID already used");
    if (c.expiresAt <= at) throw new ApiError(410, "Confirmation ID expired");
    const cart = await loadCart(user.id, tx);
    if (cart.id !== c.cartId || cart.version !== c.cartVersion)
      throw new ApiError(409, "Cart changed; preview again");
    const total = validate(user, cart, at);
    if (total !== c.totalPaise || JSON.stringify(lines(cart)) !== JSON.stringify(c.snapshot))
      throw new ApiError(409, "Cart total or prices changed; preview again");
    if (total > HIGH_VALUE_PAISE && !input.confirmHighValue)
      throw new ApiError(422, "Orders above ₹2,000 need confirmHighValue: true after asking the user again");

    const claimed = await tx.orderConfirmation.updateMany({
      where: { id: c.id, usedAt: null }, data: { usedAt: at },
    });
    if (claimed.count !== 1) throw new ApiError(409, "Confirmation ID already used");
    const order = await tx.order.create({
      data: {
        userId: user.id,
        restaurantId: cart.restaurant!.id,
        confirmationId: c.id,
        totalPaise: total,
        etaMinutes: describeCart(user, cart).etaMinutes!,
        deliveryLat: user.latitude,
        deliveryLng: user.longitude,
        createdAt: at,
        items: {
          create: cart.items.map((i) => ({
            dishId: i.dishId, name: i.dish.name, quantity: i.quantity, unitPricePaise: i.dish.pricePaise,
          })),
        },
      },
    });
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({
      where: { id: cart.id }, data: { restaurantId: null, version: { increment: 1 } },
    });
    return { orderId: order.id, status: order.status, total: total / 100, etaMinutes: order.etaMinutes };
  });
}

/** Deterministic simulator: status depends only on order time, ETA and the given instant. */
export function statusAt(createdAt: Date, eta: number, at: Date): OrderStatus {
  const minutes = (at.getTime() - createdAt.getTime()) / 60_000;
  const preparingUntil = Math.max(6, eta * 0.6);
  if (minutes < 2) return "PLACED";
  if (minutes < 5) return "ACCEPTED";
  if (minutes < preparingUntil) return "PREPARING";
  if (minutes < Math.max(preparingUntil + 1, eta)) return "OUT_FOR_DELIVERY";
  return "DELIVERED";
}

async function syncOrder(user: AuthUser, id: string, at: Date): Promise<Order> {
  const order = await db.order.findFirst({ where: { id, userId: user.id } });
  if (!order) throw new ApiError(404, "Order not found");
  if (order.status === "CANCELLED" || order.status === "DELIVERED") return order;
  const status = statusAt(order.createdAt, order.etaMinutes, at);
  if (status === order.status) return order;
  await db.order.updateMany({
    where: { id, status: order.status },
    data: { status, ...(status === "DELIVERED" && { deliveredAt: at }) },
  });
  return db.order.findUniqueOrThrow({ where: { id } });
}

export async function trackOrder(user: AuthUser, id: string, now: Clock = clock) {
  const order = await syncOrder(user, id, now());
  const items = await db.orderItem.findMany({ where: { orderId: id } });
  return {
    orderId: order.id, status: order.status, total: order.totalPaise / 100,
    etaMinutes: order.etaMinutes, placedAt: order.createdAt,
    items: items.map((i) => ({ dishId: i.dishId, name: i.name, quantity: i.quantity })),
  };
}

export async function cancelOrder(user: AuthUser, id: string, now: Clock = clock) {
  const at = now();
  await syncOrder(user, id, at);
  const result = await db.order.updateMany({
    where: { id, userId: user.id, status: { in: ["PLACED", "ACCEPTED"] } },
    data: { status: "CANCELLED", cancelledAt: at },
  });
  if (!result.count) throw new ApiError(409, "Order can no longer be cancelled");
  return { orderId: id, status: "CANCELLED" };
}
