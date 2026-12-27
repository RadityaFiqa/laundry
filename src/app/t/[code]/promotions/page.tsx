import { MessageCircle, TicketPercent } from "lucide-react";
import { notFound } from "next/navigation";
import { getTracking } from "@/modules/orders";
import { listPublicOffers } from "@/modules/promotions";
import { formatLongDate, formatRupiah } from "@/shared/lib/format";
import { whatsappUrl } from "@/shared/lib/phone";
import { ButtonLink } from "@/shared/ui/button";
import { ActionBar, Card, Screen, ScreenHeader } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";

export default async function PromotionsPage({ params }: PageProps<"/t/[code]/promotions">) {
  const { code } = await params;
  const tracking = await getTracking(code);
  if (!tracking) notFound();
  const { promotions, packages } = await listPublicOffers(tracking.shopId, tracking.timeZone);
  return (
    <Screen>
      <ScreenHeader title="Promo yang tersedia" back={`/t/${code}`} />
      {promotions.length + packages.length === 0 && <p>Belum ada promo saat ini.</p>}
      {promotions.length > 0 && <h2 className="font-semibold text-lg">Diskon</h2>}
      {promotions.map((item) => (
        <Card key={item.id}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[15px]">{item.name}</h3>
              <p className="font-bold text-2xl">{item.reward}</p>
            </div>
            <TicketPercent aria-hidden size={34} className="text-primary" />
          </div>
          <p className="mt-1 font-medium text-[13px] text-text-muted">
            {[
              item.minSubtotal > 0 && `Untuk nota minimal ${formatRupiah(item.minSubtotal)}`,
              item.endsOn &&
                `${item.minSubtotal > 0 ? "sampai" : "Sampai"} ${formatLongDate(item.endsOn)}`,
            ]
              .filter(Boolean)
              .join(", ")
              .replace(/.$/, "$&. ")}
            Sebutkan promo ini kepada kasir.
          </p>
        </Card>
      ))}
      {packages.length > 0 && <h2 className="font-semibold text-lg">Paket prabayar</h2>}
      {packages.map((item) => (
        <Card key={item.id}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[15px]">{item.name}</h3>
              <p className="font-bold text-2xl">{formatRupiah(item.price)}</p>
            </div>
            {item.saving > 0 && (
              <StatusChip tone="processing">Hemat {formatRupiah(item.saving)}</StatusChip>
            )}
          </div>
          <p className="mt-1 font-medium text-[13px] text-text-muted">
            {item.serviceName} {formatRupiah(Math.round(item.price / item.quantity))} per kg,
            berlaku {item.validDays} hari.
          </p>
        </Card>
      ))}
      <p className="font-medium text-[13px] text-text-muted">
        {packages.length > 0 && "Bayar sekali di toko, lalu kilonya dipotong setiap Anda mencuci. "}
        Satu nota memakai satu diskon.
      </p>
      <ActionBar>
        <ButtonLink
          href={whatsappUrl(
            tracking.shop.whatsapp,
            `Halo ${tracking.shop.name}, saya mau bertanya tentang promo dan paket.`,
          )}
          target="_blank"
          rel="noopener"
        >
          <MessageCircle aria-hidden size={20} />
          Tanya lewat WhatsApp
        </ButtonLink>
      </ActionBar>
    </Screen>
  );
}
