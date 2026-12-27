import { z } from "zod";

/** Kept in a cookie, so the server sends the right colors and nothing flashes. */
export const THEME_COOKIE = "lk_theme";
export const themeSchema = z.enum(["light", "dark"]);
export type Theme = z.infer<typeof themeSchema>;
