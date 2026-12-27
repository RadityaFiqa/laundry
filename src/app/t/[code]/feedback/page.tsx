import { notFound, redirect } from "next/navigation";
import { FeedbackForm } from "@/features/feedback/feedback-form";
import { TrackingFrame } from "@/features/tracking/tracking-frame";
import { getFeedbackPage } from "@/modules/feedback";
import { ButtonLink } from "@/shared/ui/button";
import { Mascot } from "@/shared/ui/mascot";

export default async function FeedbackPage({ params }: PageProps<"/t/[code]/feedback">) {
  const { code } = await params;
  const page = await getFeedbackPage(code);
  if (!page) notFound();
  if (page.sent) redirect(`/t/${code}/feedback/sent`);
  return (
    <TrackingFrame shopName={page.shopName} number={page.number}>
      <Mascot pose="curious" className="h-52" />
      {page.canReceive ? (
        <FeedbackForm code={code} />
      ) : (
        <>
          <h1 className="text-center font-bold text-2xl">Belum bisa diisi</h1>
          <p className="text-center">Feedback bisa diisi setelah cucian Anda terima.</p>
          <ButtonLink href={`/t/${code}`}>Lihat status cucian</ButtonLink>
        </>
      )}
    </TrackingFrame>
  );
}
