import { signupSchema } from "@/lib/schemas";
import { signup } from "@/lib/services/users";
import { body, handle } from "@/lib/http";

export const POST = (req: Request) => handle(async () => signup(await body(req, signupSchema)), 201);
