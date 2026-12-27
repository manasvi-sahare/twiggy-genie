import { requireUser } from "@/lib/auth";
import { placeSchema } from "@/lib/schemas";
import { placeOrder } from "@/lib/services/orders";
import { body, handle } from "@/lib/http";

export const POST = (req: Request) =>
  handle(async () => placeOrder(await requireUser(req), await body(req, placeSchema)), 201);
