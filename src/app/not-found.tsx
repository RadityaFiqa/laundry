import { ButtonLink } from "@/shared/ui/button";
import { Mascot } from "@/shared/ui/mascot";
import { Screen } from "@/shared/ui/screen";

export default function NotFound() {
  return (
    <Screen className="justify-center text-center">
      <Mascot pose="confused" className="h-52" />
      <h1 className="font-bold text-2xl">Halaman tidak ditemukan</h1>
      <p className="text-text-muted">Periksa lagi alamatnya, atau kembali ke halaman utama.</p>
      <ButtonLink href="/orders">Ke halaman utama</ButtonLink>
    </Screen>
  );
}
