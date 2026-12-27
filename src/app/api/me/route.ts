import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";

export const GET = (req: Request) => handle(() => requireUser(req));
