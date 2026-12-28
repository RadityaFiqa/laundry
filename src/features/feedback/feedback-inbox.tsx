"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Star } from "lucide-react";
import { useState } from "react";
import type { FeedbackItem } from "@/modules/feedback/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { formatRelative } from "@/shared/lib/format";
import { whatsappUrl } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { Link } from "@/shared/ui/link";
import { Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { StatusChip } from "@/shared/ui/status-chip";
import { TOPIC_LABEL } from "./labels";

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} dari 5 bintang`} className="flex shrink-0 gap-0.5">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden
          size={18}
          className={cn("text-text", value <= rating && "fill-star")}
        />
      ))}
    </span>
  );
}

function Item({
  item,
  timeZone,
  now,
  onResolve,
  isBusy,
}: {
  item: FeedbackItem;
  timeZone: string;
  now: number;
  onResolve: () => void;
  isBusy: boolean;
}) {
  const { path } = useShop();
  const { customer } = item;
  return (
    <li>
      <Card className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-[15px]">{customer.name}</h2>
            <Link
              href={path(`/orders/${item.orderId}`)}
              className="-my-4 block py-4 font-medium text-[13px] text-text-muted"
            >
              Nota {item.orderNumber},{" "}
              {formatRelative(item.submittedAt, timeZone, now).toLowerCase()}
            </Link>
          </div>
          <Stars rating={item.rating} />
        </div>
        {item.comment && (
          <p className="whitespace-pre-line break-words text-[15px]">{item.comment}</p>
        )}
        <div className="flex items-center justify-between gap-3 empty:hidden">
          {item.topics.length > 0 && (
            <p className="font-medium text-[13px] text-text-muted">
              {item.topics.map((topic) => TOPIC_LABEL[topic]).join(", ")}
            </p>
          )}
          {item.needsFollowUp && <StatusChip tone="alert">Perlu dihubungi</StatusChip>}
          {item.resolvedBy && (
            <StatusChip tone="completed">Sudah dihubungi {item.resolvedBy}</StatusChip>
          )}
        </div>
        {item.needsFollowUp && (
          <div className="grid grid-cols-2 gap-2">
            <ButtonLink
              size="md"
              variant="secondary"
              target="_blank"
              href={whatsappUrl(
                customer.whatsapp,
                `Halo ${customer.name}, terima kasih feedback-nya untuk nota ${item.orderNumber}. Boleh kami bantu perbaiki?`,
              )}
            >
              <MessageCircle aria-hidden size={20} />
              Chat {customer.name}
            </ButtonLink>
            <Button size="md" variant="outline" disabled={isBusy} onClick={onResolve}>
              Sudah dihubungi
            </Button>
          </div>
        )}
      </Card>
    </li>
  );
}

export function FeedbackInbox({ renderedAt }: { renderedAt: number }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const inbox = useQuery(trpc.feedback.inbox.queryOptions({ shop }));
  const [view, setView] = useState<"all" | "follow-up">("all");
  const resolve = useMutation(
    trpc.feedback.resolve.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.feedback.pathKey() }),
    }),
  );
  if (!inbox.data) return <LoadState query={inbox} loading="Memuat feedback..." />;
  const items = inbox.data.items.filter((item) => view === "all" || item.needsFollowUp);
  return (
    <>
      <StaleNotice query={inbox} />
      <Segmented
        label="Tampilkan"
        value={view}
        options={[
          { value: "all", label: "Semua" },
          { value: "follow-up", label: "Perlu dihubungi" },
        ]}
        onChange={setView}
      />
      {items.length === 0 && (
        <p className="text-[15px]">
          {view === "all"
            ? "Belum ada feedback. Kirim pesan selesai setelah serah terima supaya pelanggan mengisinya."
            : "Tidak ada yang perlu dihubungi."}
        </p>
      )}
      <FormError message={errorMessage(resolve.error)} />
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <Item
            key={item.id}
            item={item}
            timeZone={inbox.data.timeZone}
            now={Math.max(renderedAt, inbox.dataUpdatedAt)}
            isBusy={resolve.isPending}
            onResolve={() => resolve.mutate({ shop, id: item.id })}
          />
        ))}
      </ul>
      <Notice>Bintang 1 atau 2 otomatis ditandai supaya bisa segera dihubungi.</Notice>
    </>
  );
}
