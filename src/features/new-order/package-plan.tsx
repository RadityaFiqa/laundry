"use client";
import { CircleAlert } from "lucide-react";
import type { PackagePlan } from "@/modules/packages/contract";
import { formatQuantity, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { RadioCards } from "@/shared/ui/radio-cards";
import { Card } from "@/shared/ui/screen";
import { type Draft, payWeight, updateDraft } from "./draft";

const kg = (value: number) => formatQuantity(value, "kg");

function Figure({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="font-medium text-[13px] text-text-muted">{label}</dt>
      <dd className="font-semibold text-[15px] tabular-nums">{children}</dd>
    </div>
  );
}

/** Enough kilos: how many this order takes, with a switch to keep them for later. */
function Covered({ plan, enabled }: { plan: PackagePlan; enabled: boolean }) {
  const { shop } = useShop();
  return (
    <Card className="border-transparent bg-surface-blue">
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
        <span>
          <span className="block font-semibold text-[15px]">Pakai {plan.label}</span>
          <span className="block font-medium text-[13px] text-text-muted">
            {plan.serviceName}, berlaku sampai {formatShortDate(plan.expiresOn)}
          </span>
        </span>
        <input
          type="checkbox"
          className="size-7 shrink-0 accent-primary"
          checked={enabled}
          onChange={(event) =>
            updateDraft(shop, {
              usePackages: event.target.checked,
              benefit: null,
              benefitChosen: false,
            })
          }
        />
      </label>
      <dl className="mt-2.5 grid grid-cols-3 gap-2 border-border border-t pt-2.5">
        <Figure label={plan.before > 0 ? "Sisa kuota" : "Kuota baru"}>
          {kg(plan.before > 0 ? plan.before : plan.bought)}
        </Figure>
        <Figure label="Nota ini">{plan.used > 0 ? `-${kg(plan.used)}` : kg(0)}</Figure>
        <Figure label="Menjadi">{kg(plan.after)}</Figure>
      </dl>
    </Card>
  );
}

/** Too few kilos: the cashier chooses how the rest is paid. */
function Shortage({
  plan,
  shortage,
  draft,
  line,
}: {
  plan: PackagePlan;
  shortage: NonNullable<PackagePlan["shortage"]>;
  draft: Draft;
  line: { quantity: number; unitPrice: number; subtotal: number };
}) {
  const { shop } = useShop();
  const { kilos, amount, offers } = shortage;
  const ids = offers.map((offer) => offer.id);
  const bought = draft.items.find((item) => ids.includes(item.id));
  return (
    <>
      <Card className="flex items-start gap-3 border-status-alert">
        <CircleAlert aria-hidden size={20} className="mt-0.5 shrink-0 text-status-alert" />
        <div>
          <p className="font-semibold text-[15px]">Kuota kurang {kg(kilos)}</p>
          <p className="font-medium text-[13px] text-text-muted">
            Pilih cara membayar kekurangannya.
          </p>
        </div>
      </Card>
      <RadioCards
        label={`Kekurangan ${plan.serviceName.toLowerCase()}`}
        hideLabel
        value={bought?.id ?? "normal"}
        onChange={(value) =>
          payWeight(
            shop,
            ids,
            value === "normal" || value === "without" ? value : { packageId: value },
          )
        }
        options={[
          {
            value: "normal",
            title: "Harga biasa",
            detail: `${kg(kilos)} x ${formatRupiah(line.unitPrice)}`,
            trailing: formatRupiah(amount),
          },
          ...offers.map((offer) => ({
            value: offer.id,
            title: `Beli ${offer.name}`,
            detail: `Sisa menjadi ${kg(offer.after)}`,
            trailing: formatRupiah(offer.price),
          })),
          {
            value: "without",
            title: "Simpan kuotanya",
            detail: `Tanpa paket, ${kg(line.quantity)} x ${formatRupiah(line.unitPrice)}`,
            trailing: formatRupiah(line.subtotal),
          },
        ]}
      />
    </>
  );
}

export function PackagePlanCard({
  plan,
  draft,
  line,
}: {
  plan: PackagePlan;
  draft: Draft;
  line: { quantity: number; unitPrice: number; subtotal: number } | undefined;
}) {
  return plan.shortage && line ? (
    <Shortage plan={plan} shortage={plan.shortage} draft={draft} line={line} />
  ) : (
    <Covered plan={plan} enabled={draft.usePackages} />
  );
}
