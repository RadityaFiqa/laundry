import { cookies } from "next/headers";
import { LogoutButton } from "@/features/auth/logout-button";
import { ThemePicker } from "@/features/settings/theme-picker";
import { BottomNav } from "@/features/shell/bottom-nav";
import { ShopSwitcher } from "@/features/shell/shop-switcher";
import { listServices } from "@/modules/catalog";
import { getTeam, type ShopActor } from "@/modules/identity";
import { getShopSettings } from "@/modules/shops";
import { requirePageShop } from "@/server/http/session";
import { formatRupiah } from "@/shared/lib/format";
import { THEME_COOKIE, themeSchema } from "@/shared/lib/theme";
import { LinkList } from "@/shared/ui/link-list";
import { RefreshOnOpen } from "@/shared/ui/refresh-on-open";
import { Screen } from "@/shared/ui/screen";

async function ownerItems(owner: ShopActor, path: (to: string) => string) {
  const [services, team, shop] = await Promise.all([
    listServices(owner),
    getTeam(owner),
    getShopSettings(owner),
  ]);
  return [
    {
      href: path("/settings/services"),
      title: "Layanan dan harga",
      detail: `${services.filter((service) => service.isActive).length} layanan`,
    },
    {
      href: path("/settings/employees"),
      title: "Karyawan",
      detail: team.pending.length
        ? `${team.pending.length} menunggu persetujuan`
        : `${team.members.filter((member) => member.isActive).length} orang`,
    },
    {
      href: path("/settings/feedback"),
      title: "Feedback dan promo",
      detail:
        shop.feedbackVoucherEnabled && shop.feedbackVoucherAmount
          ? `Diskon ${formatRupiah(shop.feedbackVoucherAmount)}, berlaku ${shop.feedbackVoucherValidDays} hari`
          : "Tanpa diskon",
    },
    {
      href: path("/settings/reminders"),
      title: "Pengingat",
      detail: `Setelah ${shop.inactiveAfterDays} hari, ${
        shop.reminderVoucherEnabled && shop.reminderVoucherAmount
          ? `diskon ${formatRupiah(shop.reminderVoucherAmount)}`
          : "tanpa diskon"
      }`,
    },
  ];
}

export default async function SettingsPage({ params }: PageProps<"/s/[shop]/settings">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop);
  const isOwner = actor.role === "owner";
  const path = (to: string) => `/s/${shop}${to}`;
  const security = {
    href: path("/settings/security"),
    title: "Keamanan akun",
    detail: "Kata sandi, verifikasi, HP yang masuk",
  };
  const printer = {
    href: path("/settings/printer"),
    title: "Printer",
    detail: "Cara mencetak dan cetak contoh",
  };
  return (
    <Screen nav>
      <RefreshOnOpen />
      <ShopSwitcher
        shop={shop}
        name={actor.shopName}
        section="settings"
        isOwner={actor.role === "owner"}
      />
      <h1 className="font-bold text-2xl">Pengaturan</h1>
      {isOwner ? (
        <>
          <LinkList items={[...(await ownerItems(actor, path)), security]} />
          <LinkList
            items={[
              printer,
              {
                href: path("/settings/hours"),
                title: "Jam buka",
                detail: "Hari dan jam cabang ini buka",
              },
              {
                href: path("/settings/shop"),
                title: "Data toko",
                detail: "Nama, WhatsApp, alamat",
              },
              {
                href: path("/settings/messages"),
                title: "Teks WhatsApp",
                detail: "Pesan nota dan pesan siap",
              },
            ]}
          />
        </>
      ) : (
        <LinkList items={[security, printer]} />
      )}
      <ThemePicker
        initial={themeSchema.safeParse((await cookies()).get(THEME_COOKIE)?.value).data}
      />
      <LogoutButton />
      <p className="font-medium text-[13px] text-text-muted">
        Toko sudah tutup? Jangan lupa keluar sebelum pulang.
      </p>
      <BottomNav shop={shop} current="/settings" viewer={actor.role} />
    </Screen>
  );
}
