import { requireUser } from "@/lib/auth";
import { searchSchema } from "@/lib/schemas";
import { searchRestaurants } from "@/lib/services/catalog";
import { handle } from "@/lib/http";

export const GET = (req: Request) => handle(async () => {
  const user = await requireUser(req);
  const query = searchSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return searchRestaurants(user, query);
});
