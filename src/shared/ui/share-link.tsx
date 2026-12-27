"use client";
import { Share2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "./button";
import { CopyButton } from "./copy-button";

const never = () => () => {};

/** A link to hand to somebody: through the phone's own share menu, or copied. */
export function ShareLink({ link, text }: { link: string; text: string }) {
  const canShare = useSyncExternalStore(
    never,
    () => "share" in navigator,
    () => false,
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="select-all break-all rounded-md bg-surface-blue p-3 text-[13px]">{link}</p>
      <CopyButton text={link}>Salin tautan</CopyButton>
      {canShare && (
        <Button
          size="md"
          variant="secondary"
          // Closing the share menu is not an error.
          onClick={() => navigator.share({ text, url: link }).catch(() => {})}
        >
          <Share2 aria-hidden size={20} />
          Bagikan
        </Button>
      )}
    </div>
  );
}
