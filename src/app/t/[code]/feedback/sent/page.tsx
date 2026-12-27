import { TicketPercent } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { GoogleReviewLink } from "@/features/feedback/google-review-link";
import { TrackingFrame } from "@/features/tracking/tracking-frame";
import { getFeedbackPage } from "@/modules/feedback";
import { dayOf } from "@/shared/lib/dates";
import { formatLongDate, formatRupiah } from "@/shared/lib/format";
import { Mascot } from "@/shared/ui/mascot";
import { Card } from "@/shared/ui/screen";

/** The invitation to Google is the same for everyone, whatever they wrote or how many stars. */
export default async function FeedbackSentPage({ params }: PageProps<"/t/[code]/feedback/sent">) {
  const { code } = await params;
  const page = await getFeedbackPage(code);
  if (!page) notFound();
  if (!page.sent) redirect(`/t/${code}/feedback`);
  const { voucher, comment } = page.sent;
  return (
    <TrackingFrame shopName={page.shopName} number={page.number}>
      <div className="text-center">
        <Mascot pose="excited" className="h-48" />
        <h1 className="mt-1 font-bold text-2xl">Feedback Anda sudah kami terima</h1>
        <p className="text-text-muted">Terima kasih, kami baca satu per satu.</p>
      </div>
      {voucher && (
        <section className="rounded-lg bg-surface-blue px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-[13px] text-primary-pressed">
                Untuk cucian berikutnya
              </p>
              <h2 className="font-bold text-2xl">Diskon {formatRupiah(voucher.amount)}</h2>
            </div>
            <TicketPercent aria-hidden size={34} className="text-primary" />
          </div>
          <p className="mt-1 font-medium text-[13px]">
            Berlaku sampai {formatLongDate(dayOf(voucher.expiresAt, page.timeZone))}. Sebutkan nomor
            WhatsApp Anda, promonya otomatis muncul di kasir.
          </p>
        </section>
      )}
      {page.googleReviewUrl && (
        <Card className="flex flex-col gap-2.5">
          <h2 className="font-semibold text-lg">Mau berbagi di Google Maps?</h2>
          <p className="font-medium text-[13px] text-text-muted">
            Pengalaman Anda, baik atau kurang baik, membantu orang lain memilih laundry.
            {comment && " Cerita Anda tadi ikut tersalin, tinggal ditempel."}
          </p>
          <GoogleReviewLink url={page.googleReviewUrl} story={comment} />
          <p className="font-medium text-[13px] text-text-muted">
            Sukarela{voucher && ", dan tidak memengaruhi diskon di atas"}.
          </p>
        </Card>
      )}
    </TrackingFrame>
  );
}
