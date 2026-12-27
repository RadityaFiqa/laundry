"use client";
import { Button } from "@/shared/ui/button";
import { Screen } from "@/shared/ui/screen";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Screen className="justify-center text-center">
      <h1 className="font-bold text-2xl">Halaman belum bisa dibuka</h1>
      <p className="text-text-muted">
        Coba lagi sebentar lagi. Bila tetap gagal, beri tahu Pemilik
        {error.digest && ` kode ${error.digest}`}.
      </p>
      <Button onClick={reset}>Coba lagi</Button>
    </Screen>
  );
}
