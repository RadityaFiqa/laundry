import { Mascot } from "@/shared/ui/mascot";
import { Screen } from "@/shared/ui/screen";

export default function TrackingNotFound() {
  return (
    <Screen className="justify-center text-center">
      <Mascot pose="confused" className="h-52" />
      <h1 className="font-bold text-2xl">Nota tidak ditemukan</h1>
      <p className="text-text-muted">
        Buka lagi tautan dari pesan WhatsApp kami, atau tanyakan ke kasir.
      </p>
    </Screen>
  );
}
