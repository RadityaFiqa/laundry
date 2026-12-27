import { cookies } from "next/headers";
import { LogoutButton } from "@/features/auth/logout-button";
import { ThemePicker } from "@/features/settings/theme-picker";
import { BottomNav } from "@/features/shell/bottom-nav";
import { listServices } from "@/modules/catalog";
import { type Employee, listEmployees } from "@/modules/identity";
import { getShopSettings } from "@/modules/shop";
import { requirePageEmployee } from "@/server/http/session";
import { formatRupiah } from "@/shared/lib/format";
import { THEME_COOKIE, themeSchema } from "@/shared/lib/theme";
import { LinkList } from "@/shared/ui/link-list";
import { Screen } from "@/shared/ui/screen";

const SECURITY = {
  href: "/settings/security",
  title: "Keamanan akun",
  detail: "Verifikasi 2 langkah aktif",
};
const PRINTER = {
  href: "/settings/printer",
  title: "Printer",
  detail: "Cara mencetak dan cetak contoh",
};

async function ownerItems(owner: Employee) {
  const [services, employees, shop] = await Promise.all([
    listServices(owner),
    listEmployees(owner),
    getShopSettings(owner),
  ]);
  return [
    {
      href: "/settings/services",
      title: "Layanan dan harga",
      detail: `${services.filter((service) => service.isActive).length} layanan`,
    },
    {
      href: "/settings/employees",
      title: "Karyawan",
      detail: `${employees.filter((employee) => employee.isActive).length} orang`,
    },
    {
      href: "/settings/feedback",
      title: "Feedback dan promo",
      detail:
        shop.feedbackVoucherEnabled && shop.feedbackVoucherAmount
          ? `Diskon ${formatRupiah(shop.feedbackVoucherAmount)}, berlaku ${shop.feedbackVoucherValidDays} hari`
          : "Tanpa diskon",
    },
  ];
}

export default async function SettingsPage() {
  const employee = await requirePageEmployee();
  const isOwner = employee.role === "owner";
  return (
    <Screen nav>
      <h1 className="font-bold text-2xl">Pengaturan</h1>
      {isOwner ? (
        <>
          <LinkList items={[...(await ownerItems(employee)), SECURITY]} />
          <LinkList
            items={[
              PRINTER,
              { href: "/settings/shop", title: "Data toko", detail: "Nama, WhatsApp, jam buka" },
              {
                href: "/settings/messages",
                title: "Teks WhatsApp",
                detail: "Pesan nota dan pesan siap",
              },
            ]}
          />
        </>
      ) : (
        <LinkList items={[SECURITY, PRINTER]} />
      )}
      <ThemePicker
        initial={themeSchema.safeParse((await cookies()).get(THEME_COOKIE)?.value).data}
      />
      <LogoutButton />
      <p className="font-medium text-[13px] text-text-muted">
        Toko sudah tutup? Jangan lupa keluar sebelum pulang.
      </p>
      <BottomNav current="/settings" viewer={employee.role} />
    </Screen>
  );
}
