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
  owner: "Semua hal, termasuk laporan dan karyawan",
  cashier: "Nota, pembayaran, dan serah terima",
  operator: "Mengubah status dan rak",
};

export function describeActivity({ action, actorName, subjectName, details }: Activity) {
  const amount = formatRupiah(details.amount ?? 0);
  switch (action) {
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
      return `${actorName} mengatur ulang verifikasi ${subjectName}`;
    case "two_factor_enabled":
      return `${actorName} memasang verifikasi 2 langkah`;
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
