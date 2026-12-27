const BASE = process.env.BASE_URL ?? "http://localhost:3000";

async function call(method, path, token, data) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: data && JSON.stringify(data),
  });
  const json = await res.json();
  console.log(method, path, res.status, JSON.stringify(json).slice(0, 160));
  if (!res.ok) process.exit(1);
  return json;
}

const { token } = await call("POST", "/api/eval/token", null,
  { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 1000 });
const [restaurant] = await call("GET", "/api/restaurants?maxPrice=500", token);
if (!restaurant) throw new Error("No open restaurant right now; set FIXED_CLOCK");
const menu = await call("GET", `/api/restaurants/${restaurant.id}/menu`, token);
const dish = menu.dishes.find((d) => d.price <= 500);
await call("POST", "/api/cart", token, { dishId: dish.id, quantity: 1 });
const preview = await call("POST", "/api/orders/preview", token);
// This script stands in for the user's approval.
const order = await call("POST", "/api/orders", token, { confirmationId: preview.confirmationId, confirm: true });
await call("GET", `/api/orders/${order.orderId}`, token);
await call("POST", `/api/orders/${order.orderId}/cancel`, token);
console.log("SMOKE TEST PASSED");
