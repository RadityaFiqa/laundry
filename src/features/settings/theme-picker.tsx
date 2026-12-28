"use client";
import { useEffect, useState } from "react";
import { THEME_COOKIE, type Theme, themeSchema } from "@/shared/lib/theme";
import { Segmented } from "@/shared/ui/segmented";

type Choice = Theme | "system";
const YEAR = 31_536_000;

export function ThemePicker({ initial }: { initial: Theme | undefined }) {
  const [choice, setChoice] = useState<Choice>(initial ?? "system");
  // This screen is loaded ahead, so `initial` can be older than the last choice.
  useEffect(() => {
    setChoice(themeSchema.safeParse(document.documentElement.dataset.theme).data ?? "system");
  }, []);
  return (
    <Segmented<Choice>
      showLabel
      label="Tampilan"
      value={choice}
      options={[
        { value: "system", label: "Ikuti HP" },
        { value: "light", label: "Terang" },
        { value: "dark", label: "Gelap" },
      ]}
      onChange={(next) => {
        setChoice(next);
        const root = document.documentElement;
        const secure = window.location.protocol === "https:" ? "; secure" : "";
        if (next === "system") delete root.dataset.theme;
        else root.dataset.theme = next;
        // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing on older phones
        document.cookie = `${THEME_COOKIE}=${next === "system" ? "" : next}; path=/; samesite=lax; max-age=${next === "system" ? 0 : YEAR}${secure}`;
      }}
    />
  );
}
