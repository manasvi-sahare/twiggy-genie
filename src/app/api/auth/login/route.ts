import { loginSchema } from "@/lib/schemas";
import { login } from "@/lib/services/users";
import { body, handle } from "@/lib/http";

export const POST = (req: Request) => handle(async () => login(await body(req, loginSchema)));
