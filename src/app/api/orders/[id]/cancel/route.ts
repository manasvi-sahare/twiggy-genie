import { requireUser } from "@/lib/auth";
import { cancelOrder } from "@/lib/services/orders";
import { handle } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => cancelOrder(await requireUser(req), (await params).id));
