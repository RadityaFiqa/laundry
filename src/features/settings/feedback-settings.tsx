"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Calendar, MapPin } from "lucide-react";
import { useState } from "react";
import type { ShopSettings } from "@/modules/shop/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { ToggleCard } from "@/shared/ui/choices";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar } from "@/shared/ui/screen";
import { SavedNote } from "./saved-note";

function Form({ shop }: { shop: ShopSettings }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(shop.feedbackVoucherEnabled);
  const [amount, setAmount] = useState(shop.feedbackVoucherAmount);
  const [days, setDays] = useState(shop.feedbackVoucherValidDays);
  const [url, setUrl] = useState(shop.googleReviewUrl ?? "");
  const save = useMutation(
    trpc.shop.updateFeedback.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.shop.pathKey() }),
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({
          feedbackVoucherEnabled: enabled,
          feedbackVoucherAmount: amount || null,
          feedbackVoucherValidDays: days || null,
          googleReviewUrl: url.trim() || null,
        });
      }}
    >
      <ToggleCard
        title="Promo untuk feedback"
        detail="Satu kali per nomor pelanggan"
        checked={enabled}
        onChange={setEnabled}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Diskon"
          placeholder="Rp5.000"
          icon={Banknote}
          prefix="Rp"
          required={enabled}
          value={amount}
          onChange={setAmount}
        />
        <NumberField
          label="Berlaku"
          placeholder="30"
          icon={Calendar}
          suffix="hari"
          required={enabled}
          value={days}
          onChange={setDays}
        />
      </div>
      <Field
        label="Tautan ulasan Google Maps"
        type="url"
        icon={MapPin}
        placeholder="https://"
        help="Salin dari Profil Bisnis Google, menu Minta ulasan."
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      <Notice>
        Promo diberikan untuk feedback, bukan untuk ulasan Google. Google melarang diskon sebagai
        imbalan ulasan.
      </Notice>
      <FormError message={errorMessage(save.error)} />
      <SavedNote show={save.isSuccess} />
      <ActionBar>
        <Button type="submit" disabled={save.isPending}>
          Simpan
        </Button>
      </ActionBar>
    </form>
  );
}

export function FeedbackSettings() {
  const trpc = useTRPC();
  const shop = useQuery(trpc.shop.settings.queryOptions());
  return shop.data ? <Form shop={shop.data} /> : <LoadState query={shop} />;
}
