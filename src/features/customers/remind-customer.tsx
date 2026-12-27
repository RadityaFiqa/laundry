"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatLongDate } from "@/shared/lib/format";
import { openWhatsapp } from "@/shared/lib/open-whatsapp";
import { Button } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { RadioCards } from "@/shared/ui/radio-cards";
import { ActionBar, Card } from "@/shared/ui/screen";
import { awayText } from "./labels";

const LIST = "/customers?show=lapsed";

export function RemindCustomer({ id }: { id: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery(trpc.customers.reminder.queryOptions({ id }));
  const [optionId, setOptionId] = useState("plain");
  const mark = useMutation(trpc.customers.markReminded.mutationOptions());
  if (!query.data) return <LoadState query={query} loading="Menyiapkan pesan..." />;
  const { name, whatsapp, daysAway, remindedAt, timeZone, options } = query.data;
  const chosen = options.find((option) => option.id === optionId) ?? options[0];
  return (
    <>
      <div>
        <h2 className="font-bold text-2xl">{name}</h2>
        <p className="font-medium text-[13px] text-text-muted">{awayText(daysAway)}</p>
      </div>
      {remindedAt && (
        <Notice>
          Sudah diingatkan {formatLongDate(dayOf(new Date(remindedAt), timeZone))}. Beri jarak
          supaya pelanggan tidak terganggu.
        </Notice>
      )}
      <RadioCards
        label="Isi pesan"
        value={chosen?.id ?? null}
        onChange={setOptionId}
        options={options.map((option) => ({
          value: option.id,
          title: option.label,
          detail: option.detail,
        }))}
      />
      <section className="flex flex-col gap-1.5">
        <h3 className="font-semibold text-[15px]">Pesan untuk pelanggan</h3>
        <Card>
          <p className="whitespace-pre-line break-words text-[15px]">{chosen?.message}</p>
        </Card>
        <p className="font-medium text-[13px] text-text-muted">
          Pesan dibuka di WhatsApp dan masih bisa diubah. Anda yang menekan kirim.
        </p>
      </section>
      <ActionBar>
        <FormError message={errorMessage(mark.error)} />
        <Button
          disabled={!chosen || mark.isPending || mark.isSuccess}
          onClick={() =>
            mark.mutate(
              { id },
              {
                onSuccess: () => {
                  queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
                  router.replace(LIST);
                  if (chosen) openWhatsapp(whatsapp, chosen.message);
                },
              },
            )
          }
        >
          <MessageCircle aria-hidden size={20} />
          Buka WhatsApp
        </Button>
      </ActionBar>
    </>
  );
}
