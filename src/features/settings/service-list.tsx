"use client";
import { useQuery } from "@tanstack/react-query";
import type { Service } from "@/modules/catalog/contract";
import { useTRPC } from "@/shared/api/trpc";
import { formatRupiah, unitLabel } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { LinkRow } from "@/shared/ui/link-row";
import { ActionBar, Card } from "@/shared/ui/screen";

function Group({ title, services }: { title: string; services: Service[] }) {
  const { path } = useShop();
  if (services.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-lg">{title}</h2>
      <Card flush>
        <ul>
          {services.map((service) => (
            <LinkRow
              key={service.id}
              href={path(`/settings/services/${service.id}`)}
              title={service.name}
              detail={`per ${unitLabel(service.unit)}, ${service.turnaroundDays} hari`}
            >
              <span className="shrink-0 font-semibold text-[15px] tabular-nums">
                {formatRupiah(service.price)}
              </span>
            </LinkRow>
          ))}
        </ul>
      </Card>
    </section>
  );
}

export function ServiceList() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.catalog.services.queryOptions({ shop }));
  if (!query.data) return <LoadState query={query} loading="Memuat layanan..." />;
  const active = query.data.filter((service) => service.isActive);
  return (
    <>
      <StaleNotice query={query} />
      {active.length === 0 && <p>Belum ada layanan. Tambahkan supaya kasir bisa membuat nota.</p>}
      <Group title="Kiloan" services={active.filter((service) => service.unit === "kg")} />
      <Group title="Satuan" services={active.filter((service) => service.unit !== "kg")} />
      <Group title="Tidak dijual" services={query.data.filter((service) => !service.isActive)} />
      <p className="font-medium text-[13px] text-text-muted">
        Harga baru hanya berlaku untuk nota berikutnya.
      </p>
      <ActionBar>
        <ButtonLink href={path("/settings/services/new")}>Tambah layanan</ButtonLink>
      </ActionBar>
    </>
  );
}
