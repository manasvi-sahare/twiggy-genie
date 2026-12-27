import { requireUser } from "@/lib/auth";
import { trackOrder } from "@/lib/services/orders";
import { handle } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
export const GET = (req: Request, { params }: Ctx) =>
  handle(async () => trackOrder(await requireUser(req), (await params).id));
