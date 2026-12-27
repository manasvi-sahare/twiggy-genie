import { requireUser } from "@/lib/auth";
import { addItemSchema } from "@/lib/schemas";
import { addItem, viewCart } from "@/lib/services/cart";
import { body, handle } from "@/lib/http";

export const GET = (req: Request) => handle(async () => viewCart(await requireUser(req)));
export const POST = (req: Request) => handle(async () => {
  const user = await requireUser(req);
  const { dishId, quantity } = await body(req, addItemSchema);
  return addItem(user, dishId, quantity);
});
