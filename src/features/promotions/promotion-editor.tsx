"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Calendar, Percent, Scale, Tag } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import type { Service } from "@/modules/catalog/contract";
import type { Package } from "@/modules/packages/contract";
import type { Promotion } from "@/modules/promotions/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import type { Day } from "@/shared/lib/dates";
import { formatQuantity, formatRupiah, lineTotal } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { SelectField, ToggleCard } from "@/shared/ui/choices";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";

const TRACKING = {
  title: "Tampilkan di halaman lacak",
  detail: "Pelanggan melihatnya di bawah status cucian",
};

/** Runs after either form is stored. */
function useSaved() {
  const { path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: trpc.promotions.pathKey() });
    queryClient.invalidateQueries({ queryKey: trpc.packages.pathKey() });
    router.replace(path("/promotions"));
  };
}

function EditorForm({
  children,
  submit,
  label,
  isBusy,
  error,
}: {
  children: ReactNode;
  submit: () => void;
  label: string;
  isBusy: boolean;
  error: unknown;
}) {
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {children}
      <FormError message={errorMessage(error)} />
      <ActionBar>
        <Button type="submit" disabled={isBusy}>
          {label}
        </Button>
      </ActionBar>
    </form>
  );
}

function PromotionForm({
  current,
  services,
  today,
}: {
  current?: Promotion;
  services: Service[];
  today: Day;
}) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const onSuccess = useSaved();
  const save = useMutation(trpc.promotions.savePromotion.mutationOptions({ onSuccess }));
  const [form, setForm] = useState(
    current ?? {
      name: "",
      percentOff: null as number | null,
      amountOff: null as number | null,
      minSubtotal: 0,
      serviceId: null as string | null,
      startsOn: today,
      endsOn: null as Day | null,
      isActive: true,
      showOnTracking: true,
    },
  );
  const [kind, setKind] = useState<"percent" | "amount">(current?.amountOff ? "amount" : "percent");
  const set = (changes: Partial<typeof form>) => setForm({ ...form, ...changes });
  return (
    <EditorForm
      label="Simpan diskon"
      isBusy={save.isPending || save.isSuccess}
      error={save.error}
      submit={() =>
        save.mutate({
          shop,
          id: current?.id ?? null,
          promotion: {
            ...form,
            percentOff: kind === "percent" ? form.percentOff : null,
            amountOff: kind === "amount" ? form.amountOff : null,
          },
        })
      }
    >
      <Field
        label="Nama"
        icon={Tag}
        placeholder="Diskon akhir tahun"
        autoComplete="off"
        maxLength={60}
        required
        value={form.name}
        onChange={(event) => set({ name: event.target.value })}
      />
      <Segmented
        label="Potongan"
        showLabel
        value={kind}
        options={[
          { value: "percent", label: "Persen" },
          { value: "amount", label: "Rupiah" },
        ]}
        onChange={setKind}
      />
      {kind === "percent" ? (
        <NumberField
          key="percent"
          label="Besar potongan"
          placeholder="10"
          icon={Percent}
          suffix="persen"
          required
          value={form.percentOff}
          onChange={(percentOff) => set({ percentOff })}
        />
      ) : (
        <NumberField
          key="amount"
          label="Besar potongan"
          placeholder="Rp5.000"
          icon={Banknote}
          prefix="Rp"
          required
          value={form.amountOff}
          onChange={(amountOff) => set({ amountOff })}
        />
      )}
      <NumberField
        label="Minimal belanja"
        icon={Banknote}
        prefix="Rp"
        placeholder="Kosongkan bila tanpa minimal"
        value={form.minSubtotal || null}
        onChange={(value) => set({ minSubtotal: value ?? 0 })}
      />
      <SelectField
        label="Berlaku untuk"
        value={form.serviceId ?? "all"}
        options={[
          { value: "all", label: "Semua layanan" },
          ...services.map((service) => ({ value: service.id, label: service.name })),
        ]}
        onChange={(value) => set({ serviceId: value === "all" ? null : value })}
      />
      <div className="grid grid-cols-2 gap-2">
        <Field
          label="Mulai"
          type="date"
          required
          value={form.startsOn}
          onChange={(event) => set({ startsOn: event.target.value })}
        />
        <Field
          label="Sampai"
          type="date"
          min={form.startsOn}
          value={form.endsOn ?? ""}
          onChange={(event) => set({ endsOn: event.target.value || null })}
        />
      </div>
      <ToggleCard
        {...TRACKING}
        checked={form.showOnTracking}
        onChange={(showOnTracking) => set({ showOnTracking })}
      />
      <ToggleCard
        title="Aktif"
        detail="Matikan untuk menghentikan diskon ini"
        checked={form.isActive}
        onChange={(isActive) => set({ isActive })}
      />
    </EditorForm>
  );
}

function PackageForm({ current, services }: { current?: Package; services: Service[] }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const onSuccess = useSaved();
  const save = useMutation(trpc.packages.save.mutationOptions({ onSuccess }));
  const [form, setForm] = useState({
    name: current?.name ?? "",
    serviceId: current?.serviceId ?? services[0]?.id ?? "",
    quantity: current?.quantity ?? (null as number | null),
    price: current?.price ?? (null as number | null),
    validDays: current?.validDays ?? (null as number | null),
    isActive: current?.isActive ?? true,
    showOnTracking: current?.showOnTracking ?? true,
  });
  const set = (changes: Partial<typeof form>) => setForm({ ...form, ...changes });
  const service = services.find((item) => item.id === form.serviceId);
  const normal = service && form.quantity ? lineTotal(service.price, form.quantity) : 0;
  const saving = normal - (form.price ?? 0);
  return (
    <EditorForm
      label="Simpan paket"
      isBusy={save.isPending || save.isSuccess}
      error={save.error}
      submit={() =>
        save.mutate({
          shop,
          id: current?.id ?? null,
          package: {
            ...form,
            quantity: form.quantity ?? 0,
            price: form.price ?? 0,
            validDays: form.validDays ?? 0,
          },
        })
      }
    >
      <Field
        label="Nama"
        icon={Tag}
        placeholder="Paket 20 kilo"
        autoComplete="off"
        maxLength={60}
        required
        value={form.name}
        onChange={(event) => set({ name: event.target.value })}
      />
      <SelectField
        label="Layanan"
        value={form.serviceId}
        placeholder="Pilih layanan"
        options={services.map((item) => ({ value: item.id, label: item.name }))}
        onChange={(serviceId) => set({ serviceId })}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Isi paket"
          placeholder="20"
          icon={Scale}
          suffix="kg"
          decimals={1}
          required
          value={form.quantity}
          onChange={(quantity) => set({ quantity })}
        />
        <NumberField
          label="Harga jual"
          placeholder="Rp140.000"
          icon={Banknote}
          prefix="Rp"
          required
          value={form.price}
          onChange={(price) => set({ price })}
        />
      </div>
      <NumberField
        label="Masa berlaku"
        placeholder="60"
        icon={Calendar}
        suffix="hari"
        required
        value={form.validDays}
        onChange={(validDays) => set({ validDays })}
      />
      <ToggleCard
        {...TRACKING}
        checked={form.showOnTracking}
        onChange={(showOnTracking) => set({ showOnTracking })}
      />
      {current && (
        <ToggleCard
          title="Dijual"
          detail="Paket yang sudah dibeli tetap berlaku"
          checked={form.isActive}
          onChange={(isActive) => set({ isActive })}
        />
      )}
      {normal > 0 && form.price !== null && (
        <div className="flex items-end justify-between gap-3 rounded-lg bg-surface-blue px-3.5 py-3">
          <div>
            <p className="font-medium text-[13px]">
              Harga biasa {formatQuantity(form.quantity ?? 0, "kg")}
            </p>
            <p className="font-semibold text-[15px]">{formatRupiah(normal)}</p>
          </div>
          <div className="text-right">
            <p className="font-medium text-[13px]">
              {saving >= 0 ? "Pelanggan hemat" : "Lebih mahal dari biasa"}
            </p>
            <p className="font-bold text-2xl">{formatRupiah(Math.abs(saving))}</p>
          </div>
        </div>
      )}
      <p className="font-medium text-[13px] text-text-muted">
        Kasir memotong kilo dari paket setiap pelanggan mencuci. Sisa kilonya tampil di nota dan
        halaman lacak.
      </p>
    </EditorForm>
  );
}

export function PromotionEditor({
  promotionId,
  packageId,
}: {
  promotionId: string | null;
  packageId: string | null;
}) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const overview = useQuery(trpc.promotions.overview.queryOptions({ shop }));
  const services = useQuery(trpc.catalog.services.queryOptions({ shop }));
  const [kind, setKind] = useState<"promotion" | "package">(packageId ? "package" : "promotion");
  if (!overview.data || !services.data)
    return <LoadState query={overview.data ? services : overview} />;
  const promotion = overview.data.promotions.find((item) => item.id === promotionId);
  const pack = overview.data.packages.find((item) => item.id === packageId);
  if ((promotionId && !promotion) || (packageId && !pack)) return <p>Promo tidak ditemukan.</p>;
  const active = services.data.filter((service) => service.isActive);
  return (
    <>
      {!promotionId && !packageId && (
        <Segmented
          label="Jenis"
          value={kind}
          options={[
            { value: "promotion", label: "Diskon" },
            { value: "package", label: "Paket prabayar" },
          ]}
          onChange={setKind}
        />
      )}
      {kind === "promotion" ? (
        <PromotionForm current={promotion} services={active} today={overview.data.today} />
      ) : (
        <PackageForm
          current={pack}
          // Kilos are what a package holds.
          services={services.data.filter(
            (service) =>
              service.unit === "kg" && (service.isActive || service.id === pack?.serviceId),
          )}
        />
      )}
    </>
  );
}
