import { z } from "zod";
import { CAMPUS_PICKUP_POINTS, ITEM_CATEGORIES, ITEM_CONDITIONS } from "./constants";
import { getKarachiToday } from "./date";

export function catalogFilters(params: Record<string, string | string[] | undefined>) {
  const value = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  };
  const today = getKarachiToday();
  const validDay = (day: string) => z.string().date().safeParse(day).success && day >= today ? day : "";
  const availableFrom = validDay(value("availableFrom") || value("from"));
  const availableTo = validDay(value("availableTo") || value("to"));
  const maxPrice = value("maxDailyPrice") || value("maxPrice");
  return {
    q: value("q"),
    category: z.enum(ITEM_CATEGORIES).safeParse(value("category")).data ?? "",
    pickupPoint: z.enum(CAMPUS_PICKUP_POINTS).safeParse(value("pickupPoint")).data ?? "",
    condition: z.enum(ITEM_CONDITIONS).safeParse(value("condition")).data ?? "",
    sort: z.enum(["price_asc", "price_desc"]).safeParse(value("sort")).data ?? "",
    availableFrom,
    availableTo: availableTo >= availableFrom ? availableTo : "",
    maxDailyPrice: /^\d{1,9}$/.test(maxPrice) && Number(maxPrice) > 0 ? maxPrice : "",
  };
}

export type CatalogFilters = ReturnType<typeof catalogFilters>;
