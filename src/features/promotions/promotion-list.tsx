"use client";
import { useQuery } from "@tanstack/react-query";
import type { Promotion } from "@/modules/promotions/contract";
import { useTRPC } from "@/shared/api/trpc";
import { formatLongDate, formatNumber, formatRupiah } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { LinkRow } from "@/shared/ui/link-row";
import { ActionBar, Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { STATE_LABEL } from "./labels";

function describe({ minSubtotal, startsOn, endsOn, state }: Promotion) {
  if (state === "scheduled") return `Mulai ${formatLongDate(startsOn)}`;
  return [
    minSubtotal > 0 ? `Minimal ${formatRupiah(minSubtotal)}` : "Tanpa minimal",
    endsOn ? `sampai ${formatLongDate(endsOn)}` : "tanpa batas waktu",
  ].join(", ");
}

export function PromotionList() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const overview = useQuery(trpc.promotions.overview.queryOptions({ shop }));
  const settings = useQuery(trpc.shops.settings.queryOptions({ shop }));
  if (!overview.data || !settings.data)
    return <LoadState query={overview.data ? settings : overview} loading="Memuat promo..." />;
  const { promotions, packages } = overview.data;
  const { feedbackVoucherEnabled, feedbackVoucherAmount } = settings.data;
  return (
    <>
      <StaleNotice query={overview} />
      <h2 className="font-semibold text-lg">Diskon</h2>
      <Card flush>
        <ul>
          {promotions.map((item) => (
            <LinkRow
              key={item.id}
              href={path(`/promotions/new?promotion=${item.id}`)}
              title={`${item.name} ${item.percentOff ? `${item.percentOff}%` : formatRupiah(item.amountOff ?? 0)}`}
              detail={describe(item)}
            >
              <StatusChip tone={item.state === "running" ? "processing" : "received"}>
                {STATE_LABEL[item.state]}
              </StatusChip>
            </LinkRow>
          ))}
          <LinkRow
            href={path("/settings/feedback")}
            title={`Diskon feedback${feedbackVoucherAmount ? ` ${formatRupiah(feedbackVoucherAmount)}` : ""}`}
            detail="Otomatis setelah feedback, satu kali per nomor"
          >
            <StatusChip tone={feedbackVoucherEnabled ? "processing" : "received"}>
              {STATE_LABEL[feedbackVoucherEnabled ? "running" : "off"]}
            </StatusChip>
          </LinkRow>
        </ul>
      </Card>
      <h2 className="font-semibold text-lg">Paket prabayar</h2>
      {packages.length === 0 ? (
        <p className="text-[15px]">Belum ada paket.</p>
      ) : (
        <Card flush>
          <ul>
            {packages.map((item) => (
              <LinkRow
                key={item.id}
                href={path(`/promotions/new?package=${item.id}`)}
                title={item.name}
                detail={`${item.serviceName}, ${formatRupiah(item.price)}, berlaku ${item.validDays} hari`}
              >
                <span className="shrink-0 font-semibold text-[15px]">
                  {item.isActive ? `${formatNumber(item.activeCount)} aktif` : "Tidak dijual"}
                </span>
              </LinkRow>
            ))}
          </ul>
        </Card>
      )}
      <ButtonLink size="md" variant="outline" href={path("/customers?show=package")}>
        Lihat pelanggan paket
      </ButtonLink>
      <Notice>Satu nota memakai satu diskon. Diskon tidak bisa digabung.</Notice>
      <ActionBar>
        <ButtonLink href={path("/promotions/new")}>Buat diskon atau paket</ButtonLink>
      </ActionBar>
    </>
  );
}
