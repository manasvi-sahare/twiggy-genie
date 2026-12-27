import { requireUser } from "@/lib/auth";
import { getMenu } from "@/lib/services/catalog";
import { handle } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
export const GET = (req: Request, { params }: Ctx) =>
  handle(async () => getMenu(await requireUser(req), (await params).id));
