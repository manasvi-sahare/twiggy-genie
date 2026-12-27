import type { Prisma } from "@prisma/client";
import type { AuthUser } from "../auth";
import { clock, type Clock } from "../clock";
import { db } from "../db";
import { ApiError } from "../http";
import { dishViolation, etaMinutes, isOpenAt } from "../safety";

export const loadCart = (userId: string, tx: Prisma.TransactionClient = db) =>
  tx.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
    include: {
      restaurant: true,
      items: { include: { dish: { include: { allergens: true } } }, orderBy: { dishId: "asc" } },
    },
  });

export type FullCart = Awaited<ReturnType<typeof loadCart>>;

export const totalPaise = (cart: FullCart) =>
  cart.items.reduce((sum, i) => sum + i.quantity * i.dish.pricePaise, 0);

export const lines = (cart: FullCart) =>
  cart.items.map((i) => ({
    dishId: i.dishId, name: i.dish.name, quantity: i.quantity,
    unitPrice: i.dish.pricePaise / 100, lineTotal: (i.quantity * i.dish.pricePaise) / 100,
  }));

export function describeCart(user: AuthUser, cart: FullCart) {
  const total = totalPaise(cart);
  const r = cart.restaurant;
  return {
    restaurant: r && { id: r.id, name: r.name },
    items: lines(cart),
    subtotal: total / 100,
    total: total / 100, // dataset defines no fees or taxes
    etaMinutes: r && cart.items.length
      ? etaMinutes(Math.max(...cart.items.map((i) => i.dish.prepMinutes)), r, user) : null,
    withinBudget: user.budgetPaise === null || total <= user.budgetPaise,
  };
}

/** Throws unless every rule allows this dish for this user right now. */
export function assertOrderable(
  user: AuthUser,
  dish: FullCart["items"][number]["dish"],
  restaurant: NonNullable<FullCart["restaurant"]>,
  at: Date,
) {
  if (restaurant.city !== user.city) throw new ApiError(422, "Restaurant does not deliver to your city");
  if (!isOpenAt(restaurant.isOpen, restaurant.openHours, at)) throw new ApiError(409, "Restaurant is closed");
  const why = dishViolation(user, { ...dish, allergens: dish.allergens.map((a) => a.allergen) });
  if (why) throw new ApiError(422, `${dish.name}: ${why}`);
}

export const viewCart = async (user: AuthUser) => describeCart(user, await loadCart(user.id));

export async function addItem(user: AuthUser, dishId: string, quantity: number, now: Clock = clock) {
  await db.$transaction(async (tx) => {
    const dish = await tx.dish.findUnique({
      where: { id: dishId }, include: { allergens: true, restaurant: true },
    });
    if (!dish) throw new ApiError(404, "Dish not found");
    assertOrderable(user, dish, dish.restaurant, now());
    const cart = await loadCart(user.id, tx);
    if (cart.items.length && cart.restaurantId !== dish.restaurantId)
      throw new ApiError(409, "Cart holds another restaurant; remove those items first");
    const total = (cart.items.find((i) => i.dishId === dishId)?.quantity ?? 0) + quantity;
    if (total > 50) throw new ApiError(422, "Maximum quantity is 50");
    await tx.cartItem.upsert({
      where: { cartId_dishId: { cartId: cart.id, dishId } },
      create: { cartId: cart.id, dishId, quantity },
      update: { quantity: total },
    });
    await tx.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId, version: { increment: 1 } },
    });
  });
  return viewCart(user);
}

/** quantity 0 removes the item. */
export async function setQuantity(user: AuthUser, dishId: string, quantity: number) {
  await db.$transaction(async (tx) => {
    const cart = await loadCart(user.id, tx);
    if (!cart.items.some((i) => i.dishId === dishId)) throw new ApiError(404, "Item not in cart");
    const where = { cartId_dishId: { cartId: cart.id, dishId } };
    if (quantity === 0) await tx.cartItem.delete({ where });
    else await tx.cartItem.update({ where, data: { quantity } });
    await tx.cart.update({
      where: { id: cart.id },
      data: {
        version: { increment: 1 },
        ...(quantity === 0 && cart.items.length === 1 && { restaurantId: null }),
      },
    });
  });
  return viewCart(user);
}
