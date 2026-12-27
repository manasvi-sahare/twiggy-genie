
"use client";

import { useEffect, useState } from "react";

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const API = {
  login: "/api/auth/login",
  signup: "/api/auth/signup",
  me: "/api/me",
  restaurants: "/api/restaurants",
  cart: "/api/cart",
  preview: "/api/orders/preview",
  orders: "/api/orders",
};

async function request(
  url: string,
  token: string,
  options: RequestInit = {}
) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  priceBand: string;
  minEtaMinutes: number;
  matchingDishes: number;
  isOpenNow: boolean;
};

type Dish = {
  id: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  price: number;
  rating: number;
  allergens: string[];
  etaMinutes: number;
};

type Cart = {
  restaurant: { id: string; name: string } | null;
  items: {
    dishId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  total: number;
  etaMinutes: number | null;
  withinBudget: boolean;
};

export default function Home() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [budget, setBudget] = useState("500");
  const [allergens, setAllergens] = useState("");

  const [isSignup, setIsSignup] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);

  const [cart, setCart] = useState<Cart | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [highValueApproved, setHighValueApproved] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function notify(text: string) {
    setMessage(text);
    setError("");
  }

  function fail(err: unknown) {
    setError(
      err instanceof Error ? err.message : "Something went wrong"
    );
    setMessage("");
  }

  async function authenticate() {
    setLoading(true);
    setError("");

    try {
      const data = await request(
        isSignup ? API.signup : API.login,
        "",
        {
          method: "POST",
          body: JSON.stringify(
            isSignup
              ? {
                  email,
                  password,
                  diet,
                  city,
                  budget: budget ? Number(budget) : undefined,
                  allergens: allergens
                    .split(",")
                    .map((x) => x.trim().toLowerCase())
                    .filter(Boolean),
                }
              : { email, password }
          ),
        }
      );

      localStorage.setItem("twiggy_token", data.token);
      setToken(data.token);
      notify("Welcome to Twiggy Genie!");
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadProfile(authToken: string) {
    const data = await request(API.me, authToken);
    setProfile(data);
    setCity(data.city);
  }

  async function loadRestaurants(authToken = token) {
    const data = await request(
      `${API.restaurants}?city=${encodeURIComponent(city)}`,
      authToken
    );
    setRestaurants(data);
  }

  async function loadCart(authToken = token) {
    const data = await request(API.cart, authToken);
    setCart(data);
  }

  async function openRestaurant(restaurant: Restaurant) {
    setLoading(true);
    setSelectedRestaurant(restaurant);
    setPreview(null);
    setError("");

    try {
      const data = await request(
        `/api/restaurants/${restaurant.id}/menu`,
        token
      );
      setDishes(data.dishes);
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  async function addDish(dishId: string) {
    setLoading(true);
    setError("");

    try {
      const data = await request(API.cart, token, {
        method: "POST",
        body: JSON.stringify({ dishId, quantity: 1 }),
      });

      setCart(data);
      setPreview(null);
      notify("Dish added to your cart!");
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  async function changeQuantity(
    dishId: string,
    quantity: number
  ) {
    setLoading(true);

    try {
      const data = await request(
        `/api/cart/items/${dishId}`,
        token,
        quantity === 0
          ? { method: "DELETE" }
          : {
              method: "PATCH",
              body: JSON.stringify({ quantity }),
            }
      );

      setCart(data);
      setPreview(null);
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  async function previewOrder() {
    setLoading(true);
    setError("");

    try {
      const data = await request(API.preview, token, {
        method: "POST",
      });

      setPreview(data);
      setHighValueApproved(false);
      notify("Review your order before placing it.");
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  async function placeOrder() {
    if (!preview?.confirmationId) return;

    setLoading(true);
    setError("");

    try {
      const data = await request(API.orders, token, {
        method: "POST",
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          confirm: true,
          ...(preview.requiresExtraConfirmation
            ? { confirmHighValue: true }
            : {}),
        }),
      });

      setPreview(null);
      await loadCart();
      notify(
        `Order placed successfully! Order ID: ${data.orderId}`
      );
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("twiggy_token");
    setToken("");
    setProfile(null);
    setRestaurants([]);
    setCart(null);
    setSelectedRestaurant(null);
    setDishes([]);
    setPreview(null);
    notify("You have logged out.");
  }

  useEffect(() => {
    const saved = localStorage.getItem("twiggy_token");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function initialize() {
      setLoading(true);

      try {
        const data = await request(API.me, token);
        if (cancelled) return;

        setProfile(data);
        setCity(data.city);

        const [restaurantData, cartData] = await Promise.all([
          request(
            `${API.restaurants}?city=${encodeURIComponent(data.city)}`,
            token
          ),
          request(API.cart, token),
        ]);

        if (cancelled) return;

        setRestaurants(restaurantData);
        setCart(cartData);
      } catch (err) {
        if (cancelled) return;

        localStorage.removeItem("twiggy_token");
        setToken("");
        setProfile(null);
        fail(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function searchCity() {
    setLoading(true);

    try {
      setSelectedRestaurant(null);
      setPreview(null);
      await loadRestaurants();
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  const money = (amount: number) =>
    `₹${amount.toLocaleString("en-IN")}`;

  if (!token) {
    return (
      <main className="min-h-screen bg-orange-50 flex items-center justify-center p-5">
        <section className="bg-white w-full max-w-md rounded-3xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🍔</div>
            <h1 className="text-3xl font-black text-orange-600">
              Twiggy Genie
            </h1>
            <p className="text-gray-500 mt-2">
              Your intelligent food ordering assistant
            </p>
          </div>

          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setIsSignup(false)}
              className={`flex-1 p-3 rounded-xl font-semibold ${
                !isSignup
                  ? "bg-orange-500 text-white"
                  : "bg-gray-100"
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setIsSignup(true)}
              className={`flex-1 p-3 rounded-xl font-semibold ${
                isSignup
                  ? "bg-orange-500 text-white"
                  : "bg-gray-100"
              }`}
            >
              Sign up
            </button>
          </div>

          <div className="space-y-4">
            <input
              className="w-full border rounded-xl p-3"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <input
              className="w-full border rounded-xl p-3"
              type="password"
              placeholder="Password (minimum 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {isSignup && (
              <>
                <label className="block text-sm font-semibold">
                  Food preference
                </label>
                <select
                  className="w-full border rounded-xl p-3"
                  value={diet}
                  onChange={(e) => setDiet(e.target.value)}
                >
                  <option value="veg">Vegetarian</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-vegetarian</option>
                </select>

                <label className="block text-sm font-semibold">
                  City
                </label>
                <select
                  className="w-full border rounded-xl p-3"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                >
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>

                <input
                  className="w-full border rounded-xl p-3"
                  type="number"
                  min="1"
                  placeholder="Budget in ₹"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />

                <input
                  className="w-full border rounded-xl p-3"
                  placeholder="Allergens (comma separated)"
                  value={allergens}
                  onChange={(e) => setAllergens(e.target.value)}
                />
              </>
            )}

            <button
              onClick={authenticate}
              disabled={loading || !email || !password}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold rounded-xl p-4"
            >
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create account"
                  : "Login"}
            </button>
          </div>

          {error && (
            <p className="text-red-600 mt-4 text-sm">{error}</p>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-orange-50">
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-orange-600">
              🍔 Twiggy Genie
            </h1>
            <p className="text-xs text-gray-500">
              Your intelligent food ordering assistant
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-600">
              {profile?.email}
            </span>
            <button
              onClick={logout}
              className="bg-gray-100 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-6 grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-6">
          <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white p-8 rounded-3xl">
            <h2 className="text-3xl font-black">
              Hungry? Let's find something delicious.
            </h2>
            <p className="mt-2 opacity-90">
              Safe, personalized food ordering.
            </p>

            <div className="flex flex-wrap gap-3 mt-6">
              <select
                className="p-3 rounded-xl text-gray-800"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>

              <button
                onClick={searchCity}
                disabled={loading}
                className="bg-white text-orange-600 rounded-xl px-6 py-3 font-bold"
              >
                Find restaurants
              </button>
            </div>
          </div>

          {message && (
            <div className="bg-green-100 text-green-800 p-3 rounded-xl text-sm break-words">
              {message}
            </div>
          )}

          {error && (
            <div className="bg-red-100 text-red-700 p-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div>
            <h2 className="text-xl font-bold mb-4">
              {selectedRestaurant
                ? selectedRestaurant.name
                : "Restaurants near you"}
            </h2>

            {!selectedRestaurant && (
              <div className="grid sm:grid-cols-2 gap-4">
                {restaurants.map((restaurant) => (
                  <button
                    key={restaurant.id}
                    onClick={() => openRestaurant(restaurant)}
                    className="text-left bg-white rounded-2xl p-5 shadow-sm hover:shadow-lg transition"
                  >
                    <div className="text-3xl mb-3">🍽️</div>
                    <h3 className="font-bold text-lg">
                      {restaurant.name}
                    </h3>
                    <p className="text-gray-500 text-sm">
                      {restaurant.cuisine}
                    </p>
                    <div className="flex justify-between mt-4 text-sm">
                      <span>⭐ {restaurant.rating}</span>
                      <span>
                        {restaurant.minEtaMinutes} min
                      </span>
                    </div>
                    <p className="text-xs text-green-700 mt-2">
                      {restaurant.matchingDishes} matching dishes
                    </p>
                  </button>
                ))}
              </div>
            )}

            {selectedRestaurant && (
              <div>
                <button
                  onClick={() => {
                    setSelectedRestaurant(null);
                    setDishes([]);
                  }}
                  className="text-orange-600 font-semibold mb-4"
                >
                  ← Back to restaurants
                </button>

                <div className="grid sm:grid-cols-2 gap-4">
                  {dishes.map((dish) => (
                    <div
                      key={dish.id}
                      className="bg-white rounded-2xl p-5 shadow-sm"
                    >
                      <div className="flex justify-between gap-2">
                        <h3 className="font-bold">{dish.name}</h3>
                        <span className="text-green-700 text-xs">
                          {dish.vegType}
                        </span>
                      </div>

                      <p className="text-gray-500 text-sm mt-2">
                        ⭐ {dish.rating} · 🌶️ {dish.spiceLevel}/5
                      </p>

                      <p className="text-xs text-gray-500 mt-1">
                        {dish.jainFriendly ? "Jain friendly · " : ""}
                        {dish.allergens.length
                          ? `Contains: ${dish.allergens.join(", ")}`
                          : "No listed allergens"}
                      </p>

                      <div className="flex justify-between items-center mt-4">
                        <span className="font-black text-lg">
                          {money(dish.price)}
                        </span>
                        <button
                          onClick={() => addDish(dish.id)}
                          disabled={loading}
                          className="bg-orange-500 text-white rounded-xl px-4 py-2 font-semibold disabled:opacity-50"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!loading &&
              !selectedRestaurant &&
              restaurants.length === 0 && (
                <p className="text-gray-500 bg-white rounded-xl p-5">
                  No restaurants found. Try another city.
                </p>
              )}
          </div>
        </section>

        <aside className="bg-white rounded-3xl shadow-sm p-5 h-fit lg:sticky lg:top-28">
          <h2 className="text-xl font-black mb-4">
            🛒 Your Cart
          </h2>

          {cart?.restaurant && (
            <p className="text-sm text-gray-500 mb-3">
              {cart.restaurant.name}
            </p>
          )}

          {!cart?.items?.length ? (
            <p className="text-gray-400 py-8 text-center">
              Your cart is empty.
            </p>
          ) : (
            <div className="space-y-4">
              {cart.items.map((item) => (
                <div
                  key={item.dishId}
                  className="border-b pb-3"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-sm">
                      {item.name}
                    </span>
                    <span className="font-semibold">
                      {money(item.lineTotal)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mt-2">
                    <button
                      onClick={() =>
                        changeQuantity(
                          item.dishId,
                          item.quantity - 1
                        )
                      }
                      className="bg-gray-100 w-8 h-8 rounded-lg"
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() =>
                        changeQuantity(
                          item.dishId,
                          item.quantity + 1
                        )
                      }
                      className="bg-gray-100 w-8 h-8 rounded-lg"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex justify-between font-black text-xl pt-2">
                <span>Total</span>
                <span>{money(cart.total)}</span>
              </div>

              {cart.etaMinutes !== null && (
                <p className="text-gray-500 text-sm">
                  Estimated delivery: {cart.etaMinutes} minutes
                </p>
              )}

              {!cart.withinBudget && (
                <p className="text-red-600 text-sm">
                  Your cart exceeds your budget.
                </p>
              )}

              <button
                onClick={previewOrder}
                disabled={loading || !cart.withinBudget}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white p-4 rounded-xl font-bold"
              >
                Preview order
              </button>
            </div>
          )}

          {preview && (
            <div className="mt-6 bg-orange-50 border border-orange-200 rounded-2xl p-4">
              <h3 className="font-black text-lg">
                Order confirmation
              </h3>

              <p className="text-sm text-gray-600 mt-2">
                Please review your order before placing it.
              </p>

              {preview.cart.items.map((item: any) => (
                <div
                  key={item.dishId}
                  className="flex justify-between text-sm mt-3"
                >
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span>{money(item.lineTotal)}</span>
                </div>
              ))}

              <div className="border-t border-orange-200 mt-4 pt-3 flex justify-between font-black">
                <span>Total</span>
                <span>{money(preview.cart.total)}</span>
              </div>

              {preview.requiresExtraConfirmation && (
                <label className="flex gap-2 mt-4 text-sm">
                  <input
                    type="checkbox"
                    checked={highValueApproved}
                    onChange={(e) =>
                      setHighValueApproved(e.target.checked)
                    }
                  />
                  I explicitly approve this order above ₹2,000.
                </label>
              )}

              <button
                onClick={placeOrder}
                disabled={
                  loading ||
                  (preview.requiresExtraConfirmation &&
                    !highValueApproved)
                }
                className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl p-3 mt-4 font-bold"
              >
                Confirm and place order
              </button>

              <button
                onClick={() => setPreview(null)}
                className="w-full text-gray-500 p-3 text-sm"
              >
                Cancel
              </button>
            </div>
          )}
        </aside>
      </div>

      <footer className="text-center text-gray-400 text-xs p-8">
        Twiggy Genie · Intelligent food ordering
      </footer>
    </main>
  );
}
