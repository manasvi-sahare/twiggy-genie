import { evalTokenSchema } from "@/lib/schemas";
import { evalToken } from "@/lib/services/users";
import { body, handle } from "@/lib/http";

export const POST = (req: Request) => handle(async () => evalToken(await body(req, evalTokenSchema)));
