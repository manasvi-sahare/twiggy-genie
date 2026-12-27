import { requireUser } from "@/lib/auth";
import { quantitySchema } from "@/lib/schemas";
import { setQuantity } from "@/lib/services/cart";
import { body, handle } from "@/lib/http";

type Ctx = { params: Promise<{ dishId: string }> };
export const PATCH = (req: Request, { params }: Ctx) => handle(async () => {
  const user = await requireUser(req);
  const { quantity } = await body(req, quantitySchema);
  return setQuantity(user, (await params).dishId, quantity);
});
export const DELETE = (req: Request, { params }: Ctx) =>
  handle(async () => setQuantity(await requireUser(req), (await params).dishId, 0));
