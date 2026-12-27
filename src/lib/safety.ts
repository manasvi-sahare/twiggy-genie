import type { Diet, VegType } from "@prisma/client";

export interface Eater { diet: Diet; allergens: string[] }
export interface Food { vegType: VegType; jainFriendly: boolean; allergens: string[] }

/** Returns why the dish is forbidden, or null when it is allowed. */

function normalizeAllergen(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function dishViolation(eater: Eater, dish: Food): string | null {
  if (eater.diet === "veg" && dish.vegType !== "veg") {
    return "not vegetarian";
  }

  if (eater.diet === "jain" && (dish.vegType !== "veg" || !dish.jainFriendly)) {
    return "not Jain-friendly";
  }

  if (eater.diet === "eggetarian" && dish.vegType === "nonveg") {
    return "non-vegetarian";
  }

  const restricted = new Set(eater.allergens.map(normalizeAllergen));

  const hit = dish.allergens.find((a) => restricted.has(normalizeAllergen(a)));

  if (hit) return `contains allergen: ${hit}`;

  if (restricted.has("egg") && dish.vegType === "egg") {
    return "contains allergen: egg";
  }

  return null;
}


/** open_hours is "HH:MM-HH:MM" in IST and may cross midnight. */
export function isOpenAt(isOpen: boolean, openHours: string, now: Date): boolean {
  if (!isOpen) return false;
  const [start, end] = openHours.split("-").map((t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  });
  const t = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  return start <= end ? t >= start && t < end : t >= start || t < end;
}

type Point = { latitude: number; longitude: number };

export function distanceKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const SPEED_KMPH = 25; // assumed average delivery speed

export const etaMinutes = (prep: number, from: Point, to: Point): number =>
  prep + Math.ceil((distanceKm(from, to) / SPEED_KMPH) * 60);
