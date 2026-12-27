import { z } from "zod";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function body<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const json: unknown = await req.json().catch(() => { throw new ApiError(400, "Body must be JSON"); });
  return schema.parse(json);
}

export async function handle(fn: () => Promise<unknown>, status = 200): Promise<Response> {
  try {
    return Response.json(await fn(), { status });
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError)
      return Response.json({ error: "Invalid input", issues: error.issues }, { status: 400 });
    console.error(error);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}
