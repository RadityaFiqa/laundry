import { CopyButton } from "@/shared/ui/copy-button";

export function TemporaryPassword({ name, password }: { name: string; password: string }) {
  return (
    <section
      aria-label="Kata sandi sementara"
      className="flex flex-col gap-3 rounded-lg bg-surface-blue p-4"
    >
      <p className="font-semibold text-[15px]">Kata sandi sementara untuk {name}</p>
      <p className="font-bold font-mono text-2xl" data-testid="temporary-password">
        {password}
      </p>
      <p className="font-medium text-[13px]">
        Hanya tampil sekali. Berikan langsung ke orangnya, dan ia akan diminta menggantinya.
      </p>
      <CopyButton text={password}>Salin kata sandi</CopyButton>
    </section>
  );
}
