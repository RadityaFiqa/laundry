import { STATUS_LABEL } from "@/features/orders/labels";
import type { Activity, EmployeeRole } from "@/modules/identity/contract";
import type { OrderStatus } from "@/modules/orders/contract";
import { formatRupiah } from "@/shared/lib/format";

export const ROLE_LABEL: Record<EmployeeRole, string> = {
  owner: "Pemilik",
  cashier: "Kasir",
  operator: "Petugas",
};

export const ROLE_HELP: Record<EmployeeRole, string> = {
  owner: "Pemilik: semua cabang, laporan, dan karyawan.",
  cashier: "Kasir: nota, pembayaran, serah terima, dan pelanggan.",
  operator: "Petugas: mengubah status dan rak.",
};

export function describeActivity({ action, actorName, subjectName, details }: Activity) {
  const amount = formatRupiah(details.amount ?? 0);
  switch (action) {
    case "business_registered":
      return `${actorName} mendaftarkan laundry`;
    case "employee_approved":
      return `${actorName} menyetujui ${subjectName ?? "karyawan"}`;
    case "employee_rejected":
      return `${actorName} menolak satu pendaftaran`;
    case "shops_changed":
      return `${actorName} mengubah cabang ${subjectName}`;
    case "registration_opened":
      return `${actorName} membuka pendaftaran karyawan`;
    case "registration_closed":
      return `${actorName} menutup pendaftaran karyawan`;
    case "join_link_changed":
      return `${actorName} mengganti tautan pendaftaran`;
    case "password_link_created":
      return `${actorName} membuat tautan kata sandi untuk ${subjectName}`;
    case "session_ended":
      return `${actorName} mengeluarkan salah satu HP`;
    case "two_factor_disabled":
      return `${actorName} mematikan verifikasi 2 langkah`;
    case "shop_created":
      return `${actorName} menambah cabang`;
    case "shop_updated":
      return `${actorName} mengubah data cabang`;
    case "opening_hours_changed":
      return `${actorName} mengubah jam buka`;
    case "service_changed":
      return `${actorName} mengubah layanan atau harga`;
    case "reminder_settings_changed":
      return `${actorName} mengubah pengaturan pengingat`;
    case "customer_erased":
      return `${actorName} menghapus data satu pelanggan`;
    case "employee_created":
      return `${actorName} membuat akun ${subjectName}`;
    case "role_changed":
      return `${actorName} mengubah peran ${subjectName}${details.role ? ` menjadi ${ROLE_LABEL[details.role]}` : ""}`;
    case "employee_deactivated":
      return `${actorName} menonaktifkan akun ${subjectName}`;
    case "employee_activated":
      return `${actorName} mengaktifkan akun ${subjectName}`;
    case "password_reset":
      return `${actorName} mengatur ulang kata sandi ${subjectName}`;
    case "password_changed":
      return `${actorName} mengganti kata sandi`;
    case "two_factor_reset":
      return `${actorName} mematikan verifikasi ${subjectName}`;
    case "two_factor_enabled":
      return `${actorName} mengaktifkan verifikasi 2 langkah`;
    case "recovery_code_used":
      return `${actorName} masuk dengan kode cadangan`;
    case "order_created":
      return `${actorName} membuat nota`;
    case "status_changed":
      return `${actorName} memindahkan ke ${STATUS_LABEL[details.status as OrderStatus] ?? "tahap lain"}`;
    case "order_held":
      return `${actorName} menahan pesanan`;
    case "order_released":
      return `${actorName} melepas pesanan`;
    case "order_cancelled":
      return `${actorName} membatalkan nota`;
    case "payment_received":
      return `${actorName} menerima ${amount}`;
    case "payment_voided":
      return `${actorName} membatalkan pembayaran ${amount}`;
  }
}
