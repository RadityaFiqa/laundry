"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type OpeningHours, openingHoursSchema } from "@/modules/shops/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

function read(data: FormData) {
  return openingHoursSchema.safeParse(
    DAYS.flatMap((_, i) =>
      data.has(`open-${i + 1}`)
        ? [
            {
              weekday: i + 1,
              opensAt: String(data.get(`from-${i + 1}`)),
              closesAt: String(data.get(`to-${i + 1}`)),
            },
          ]
        : [],
    ),
  );
}

export function OpeningHoursForm({ shop }: { shop: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const hours = useQuery(trpc.shops.hours.queryOptions({ shop }));
  const save = useMutation(
    trpc.shops.setHours.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.shops.hours.pathKey() }),
    }),
  );
  const check = useMutation({
    mutationFn: async (data: FormData) => {
      const parsed = read(data);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      await save.mutateAsync({ shop, hours: parsed.data });
    },
  });

  if (!hours.data)
    return hours.isError ? (
      <p role="alert">{errorMessage(hours.error)}</p>
    ) : (
      <p className="text-text-muted">Memuat jam buka...</p>
    );
  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit((data) => check.mutate(data))}>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-3.5">
        {DAYS.map((name, i) => (
          <DayRow key={name} name={name} weekday={i + 1} hours={hours.data} />
        ))}
      </ul>
      <p className="text-[13px] text-text-muted">
        Tanggal siap di nota baru melompati hari tutup. Nota yang sudah dibuat tidak berubah.
      </p>
      <FormError message={save.error ? errorMessage(save.error) : check.error?.message} />
      {check.isSuccess && <p role="status">Jam buka tersimpan.</p>}
      <Button type="submit" disabled={check.isPending}>
        Simpan jam buka
      </Button>
    </form>
  );
}

const TIME = "h-12 min-w-0 rounded-md border border-border-control bg-surface px-2";

function DayRow({ name, weekday, hours }: { name: string; weekday: number; hours: OpeningHours }) {
  const day = hours.find((h) => h.weekday === weekday);
  return (
    <li className="group flex items-center gap-2 py-2">
      <label className="flex h-12 flex-1 cursor-pointer items-center gap-3 font-semibold text-[15px]">
        <input
          type="checkbox"
          name={`open-${weekday}`}
          defaultChecked={!!day}
          className="size-6 accent-primary"
        />
        {name}
      </label>
      <span className="text-text-muted group-has-checked:hidden">Tutup</span>
      <span className="hidden items-center gap-1 group-has-checked:flex">
        <input
          type="time"
          name={`from-${weekday}`}
          aria-label={`${name}, buka`}
          defaultValue={day?.opensAt ?? "08:00"}
          className={TIME}
        />
        -
        <input
          type="time"
          name={`to-${weekday}`}
          aria-label={`${name}, tutup`}
          defaultValue={day?.closesAt ?? "20:00"}
          className={TIME}
        />
      </span>
    </li>
  );
}
