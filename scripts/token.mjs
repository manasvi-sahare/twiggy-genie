// Usage: npm run token -- [diet] [city] [budget] [allergen,allergen]
const [diet = "veg", city = "Bengaluru", budget = "1000", allergens = ""] = process.argv.slice(2);
const res = await fetch(`${process.env.BASE_URL ?? "http://localhost:3000"}/api/eval/token`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ diet, city, budget: Number(budget), allergens: allergens.split(",").filter(Boolean) }),
});
const json = await res.json();
if (!res.ok) { console.error(json); process.exit(1); }
console.log(json.token);
