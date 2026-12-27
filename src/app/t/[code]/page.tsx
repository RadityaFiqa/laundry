import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PACKAGE_STATE_LABEL } from "@/features/packages/labels";
import { Quota } from "@/features/packages/quota";
import { HEADLINE, NOW, POSE } from "@/features/tracking/labels";
import { TrackingFrame } from "@/features/tracking/tracking-frame";
import { getFeedbackPage } from "@/modules/feedback";
import { getTracking, type Tracking } from "@/modules/orders";
import { listPublicOffers } from "@/modules/promotions";
import { cn } from "@/shared/lib/cn";
import {
  formatDateTime,
  formatLongDate,
  formatNumber,
  formatQuantity,
  formatRupiah,
} from "@/shared/lib/format";
import { whatsappUrl } from "@/shared/lib/phone";
import { AmountRow } from "@/shared/ui/amount-row";
import { ButtonLink } from "@/shared/ui/button";
import { Mascot } from "@/shared/ui/mascot";
import { Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { Timeline } from "@/shared/ui/timeline";

const STEPS = ["received", "processing", "ready", "completed"] as const;
const STEP_LABEL = {
  received: "Diterima",
  processing: "Diproses",
  ready: "Siap diambil",
  completed: "Selesai",
};

function stepDetail(step: (typeof STEPS)[number], tracking: Tracking) {
  if (step === "processing" && tracking.stage === "processing") return NOW[tracking.status] ?? null;
  const at = tracking.times[step];
  if (at) return formatDateTime(at, tracking.timeZone);
  return step === "ready" && tracking.stage !== "completed"
    ? `Perkiraan ${formatDateTime(tracking.dueAt, tracking.timeZone)}`
    : null;
}

function Explanation({ tracking }: { tracking: Tracking }) {
  if (!tracking.hasLaundry) return "Kilonya bisa dipakai mulai cucian berikutnya.";
  if (tracking.stage === "completed") return "Terima kasih sudah mencuci di tempat kami.";
  const hours = tracking.shop.openingHours ? `${tracking.shop.openingHours}. ` : "";
  if (tracking.stage === "ready") return `${hours}Tunjukkan nomor nota kepada kasir.`;
  return `Perkiraan siap ${formatDateTime(tracking.dueAt, tracking.timeZone)}. ${hours}`;
}

/** Server-rendered on purpose: customers open it once, on any phone. */
export default async function TrackingPage({ params }: PageProps<"/t/[code]">) {
  const { code } = await params;
  const tracking = await getTracking(code);
  if (!tracking) notFound();
  const [offers, feedback] = await Promise.all([
    listPublicOffers(tracking.shopId, tracking.timeZone),
    getFeedbackPage(code),
  ]);
  const usesPackage = tracking.packages.some((owned) => owned.usedHere > 0);
  const ready = tracking.stage === "ready";
  const asksFeedback = feedback?.canReceive && !feedback.sent;
  const current = STEPS.indexOf(tracking.stage);
  return (
    <TrackingFrame shopName={tracking.shop.name} number={tracking.number}>
      <section
        className={cn(
          "flex flex-col gap-1 rounded-lg px-4 py-3.5",
          ready ? "bg-highlight" : "bg-surface-blue",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-bold text-2xl">
            {tracking.hasLaundry ? HEADLINE[tracking.status] : "Paket Anda sudah aktif"}
          </h1>
          <Mascot pose={POSE[tracking.status]} className="mx-0 h-32 w-32 shrink-0" />
        </div>
        <p className="text-[15px]">
          <Explanation tracking={tracking} />
        </p>
      </section>
      {asksFeedback && (
        <ButtonLink href={`/t/${code}/feedback`} prefetch={false}>
          Beri feedback
        </ButtonLink>
      )}
      {tracking.hasLaundry && (
        <Card>
          <Timeline
            steps={STEPS.map((step, index) => ({
              label: STEP_LABEL[step],
              state:
                index < current || tracking.stage === "completed"
                  ? "done"
                  : index === current
                    ? "current"
                    : "todo",
              detail: stepDetail(step, tracking),
            }))}
          />
        </Card>
      )}
      {tracking.packages.map((owned) => (
        <Card key={owned.id} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-[15px]">{owned.name} Anda</h2>
            <StatusChip tone={owned.state === "active" ? "processing" : "received"}>
              {PACKAGE_STATE_LABEL[owned.state]}
            </StatusChip>
          </div>
          <Quota remaining={owned.remaining} quantity={owned.quantity} />
          <p className="font-medium text-[13px] text-text-muted">
            {owned.usedHere > 0 && `Nota ini memakai ${formatQuantity(owned.usedHere, "kg")}. `}
            Berlaku sampai {formatLongDate(owned.expiresOn)}.
          </p>
        </Card>
      ))}
      <Card className="flex flex-col gap-1.5">
        <p className="border-border border-b pb-2 font-medium text-[13px] text-text-muted">
          {tracking.items
            .map(({ name, unit, quantity }) =>
              unit === "kg"
                ? `${formatQuantity(quantity, "kg")} ${name.toLowerCase()}`
                : `${formatNumber(quantity)} ${name.toLowerCase()}`,
            )
            .join(", ")}
        </p>
        <AmountRow muted label={usesPackage ? "Yang dibayar" : "Total"}>
          {formatRupiah(tracking.total)}
        </AmountRow>
        {tracking.paid > 0 && tracking.balanceDue > 0 && (
          <AmountRow muted label="DP dibayar">
            -{formatRupiah(tracking.paid)}
          </AmountRow>
        )}
        <AmountRow
          label={tracking.balanceDue > 0 ? "Sisa, bayar di toko" : "Sudah lunas"}
          size="strong"
        >
          {formatRupiah(tracking.balanceDue)}
        </AmountRow>
      </Card>
      <ButtonLink
        size="md"
        variant={ready ? "primary" : "secondary"}
        href={whatsappUrl(
          tracking.shop.whatsapp,
          `Halo ${tracking.shop.name}, saya mau bertanya tentang nota ${tracking.number}.`,
        )}
        target="_blank"
        rel="noopener"
      >
        <MessageCircle aria-hidden size={20} />
        Chat laundry
      </ButtonLink>
      {offers.promotions.length + offers.packages.length > 0 && (
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[15px]">Promo untuk Anda</h2>
            <Link
              href={`/t/${code}/promotions`}
              prefetch={false}
              className="flex min-h-12 items-center font-semibold text-[15px] text-primary-pressed"
            >
              Lihat semua
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {[
              ...offers.packages.slice(0, 1).map((item) => ({
                id: item.id,
                title: item.name,
                value:
                  item.saving > 0 ? `Hemat ${formatRupiah(item.saving)}` : formatRupiah(item.price),
                detail: item.serviceName,
              })),
              ...offers.promotions.slice(0, offers.packages.length > 0 ? 1 : 2).map((item) => ({
                id: item.id,
                title: `Diskon ${item.reward}`,
                value: item.name,
                detail:
                  item.minSubtotal > 0
                    ? `Minimal ${formatRupiah(item.minSubtotal)}`
                    : "Tanpa minimal",
              })),
            ].map((offer) => (
              <li key={offer.id} className="rounded-lg border border-border bg-surface px-3 py-2.5">
                <p className="font-semibold text-[15px]">{offer.title}</p>
                <p className="font-semibold text-[15px] text-primary-pressed">{offer.value}</p>
                <p className="font-medium text-[13px] text-text-muted">{offer.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </TrackingFrame>
  );
}
