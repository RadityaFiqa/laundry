import "server-only";
import { cache } from "react";
import { enterShop } from "@/modules/identity";

/**
 * enterShop, asked once while a page is rendered: the layout, the page, and each query need the
 * same answer. Nothing is kept between requests, so a branch taken away closes right away.
 */
export const openShop = cache(enterShop);
