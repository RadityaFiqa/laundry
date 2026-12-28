import { requirePageShop } from "@/server/http/session";

/**
 * Checks the branch before the loading screen starts the response, so a branch that cannot be
 * reached still answers 404. Layouts are kept while moving around, so every page checks again.
 */
export default async function BranchLayout({ children, params }: LayoutProps<"/s/[shop]">) {
  await requirePageShop((await params).shop);
  return children;
}
