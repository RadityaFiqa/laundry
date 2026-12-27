"use client";
import { MapPin } from "lucide-react";
import { ButtonLink } from "@/shared/ui/button";

/** Copies the customer's own words on the way out, only when they press it. */
export function GoogleReviewLink({ url, story }: { url: string; story: string | null }) {
  return (
    <ButtonLink
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        if (story) navigator.clipboard?.writeText(story).catch(() => {});
      }}
    >
      <MapPin aria-hidden size={20} />
      Tulis ulasan di Google Maps
    </ButtonLink>
  );
}
