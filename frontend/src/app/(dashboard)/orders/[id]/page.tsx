"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDate, formatIndoDateOnly } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState } from "react";
import {
  Receipt,
  Clock,
  CreditCard,
  Printer,
  ChevronRight,
  CheckCircle,
  Calendar,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface OrderItem {
  id: string;
  service_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

interface OrderHistory {
  id: string;
  previous_status: string;
  new_status: string;
  changer_name: string;
  notes: string;
  created_at: string;
}

interface OrderDetail {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  customer_id: string;
  status: string;
  received_at: string;
  estimated_finished_at: string;
  finished_at: string | null;
  subtotal: number;
  discount: number;
  total: number;
  payment_status: string;
  notes: string;
  creator_name: string;
  created_at: string;
  items: OrderItem[];
  histories: OrderHistory[];
}

interface Payment {
  id: string;
  amount: number;
  payment_method: string;
  paid_at: string;
  receiver_name: string;
  reference_no?: string;
  notes?: string;
}

const statusSchema = zod.object({
  status: zod.enum(["RECEIVED", "WASHING", "DRYING", "IRONING", "READY_FOR_PICKUP", "COMPLETED", "CANCELLED"]),
  notes: zod.string().optional(),
});

type StatusForm = zod.infer<typeof statusSchema>;

const paymentSchema = zod.object({
  amount: zod.preprocess(
    (val) => Number(val),
    zod.number().min(100, "Nominal minimal Rp 100").positive()
  ),
  payment_method: zod.enum(["CASH", "TRANSFER", "QRIS"]),
  reference_number: zod.string().optional(),
  notes: zod.string().optional(),
});

type PaymentForm = zod.infer<typeof paymentSchema>;

export default function OrderDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [receiptSize, setReceiptSize] = useState<"58mm" | "80mm">("58mm");
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);

  // Fetch Order
  const { data: order, isLoading: orderLoading } = useQuery<OrderDetail>({
    queryKey: ["order-detail", id],
    queryFn: async () => {
      const response = await api.get(`/orders/${id}`);
      return response.data.data;
    },
  });

  // Fetch Order Payments
  const { data: payments, isLoading: paymentsLoading } = useQuery<Payment[]>({
    queryKey: ["order-payments", id],
    queryFn: async () => {
      const response = await api.get(`/orders/${id}/payments`);
      return response.data.data;
    },
  });

  // Status Form
  const {
    register: regStatus,
    handleSubmit: handleStatusSubmit,
    setValue: setStatusVal,
    watch: watchStatus,
    reset: resetStatus,
    formState: { errors: statusErrors },
  } = useForm<any>({
    resolver: zodResolver(statusSchema) as any,
  });

  const selectedStatus = watchStatus("status");

  // Payment Form
  const {
    register: regPayment,
    handleSubmit: handlePaymentSubmit,
    setValue: setPaymentVal,
    watch: watchPayment,
    reset: resetPayment,
    formState: { errors: paymentErrors },
  } = useForm<any>({
    resolver: zodResolver(paymentSchema) as any,
  });

  const selectedMethod = watchPayment("payment_method");

  // Mutations
  const updateStatusMutation = useMutation({
    mutationFn: async (formData: any) => {
      const response = await api.patch(`/orders/${id}/status`, formData);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Status pesanan berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: ["order-detail", id] });
      setStatusDialogOpen(false);
      resetStatus();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal memperbarui status");
    },
  });

  const addPaymentMutation = useMutation({
    mutationFn: async (formData: any) => {
      const response = await api.post(`/orders/${id}/payments`, formData);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Pembayaran berhasil dicatat!");
      queryClient.invalidateQueries({ queryKey: ["order-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["order-payments", id] });
      setPaymentDialogOpen(false);
      resetPayment();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal mencatat pembayaran");
    },
  });

  if (orderLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-400 border-t-transparent"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-slate-700">Pesanan Tidak Ditemukan</h2>
        <Button onClick={() => router.push("/orders")} className="mt-4">
          Kembali ke Daftar Pesanan
        </Button>
      </div>
    );
  }

  // Calculate unpaid balance
  const totalPaid = payments?.reduce((acc, curr) => acc + curr.amount, 0) || 0;
  const balanceDue = Math.max(0, order.total - totalPaid);

  const getStatusBadge = (s: string) => {
    const maps: Record<string, string> = {
      RECEIVED: "bg-blue-100 text-blue-800",
      WASHING: "bg-purple-100 text-purple-800",
      DRYING: "bg-yellow-100 text-yellow-800",
      IRONING: "bg-pink-100 text-pink-800",
      READY_FOR_PICKUP: "bg-indigo-100 text-indigo-800",
      COMPLETED: "bg-green-100 text-green-800",
      CANCELLED: "bg-red-100 text-red-800",
    };
    return maps[s] || "bg-slate-100 text-slate-800";
  };

  const getPaymentBadge = (s: string) => {
    const maps: Record<string, string> = {
      PAID: "bg-green-100 text-green-800",
      PARTIALLY_PAID: "bg-orange-100 text-orange-800",
      UNPAID: "bg-red-100 text-red-800",
    };
    return maps[s] || "bg-slate-100 text-slate-800";
  };

  const openStatusDialog = () => {
    resetStatus({ status: order.status as any, notes: "" });
    setStatusDialogOpen(true);
  };

  const openPaymentDialog = () => {
    resetPayment({ amount: balanceDue, payment_method: "CASH", reference_number: "", notes: "" });
    setPaymentDialogOpen(true);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Print Style Injector */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-receipt-content, #print-receipt-content * {
            visibility: visible;
          }
          #print-receipt-content {
            position: absolute;
            left: 0;
            top: 0;
            width: ${receiptSize === "58mm" ? "58mm" : "80mm"};
            font-size: 11px;
            font-family: monospace;
            padding: 5px;
            margin: 0;
            background: white;
            color: black;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Breadcrumbs and Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <div className="flex items-center gap-1 text-sm text-slate-400 font-medium">
            <Link href="/orders" className="hover:text-slate-600">Pesanan</Link>
            <ChevronRight className="h-3 w-3" />
            <span>Detail</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-800">
            Invoice {order.invoice_number}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => setReceiptDialogOpen(true)}
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak Struk</span>
          </Button>

          {order.status !== "COMPLETED" && order.status !== "CANCELLED" && (
            <Button
              onClick={openStatusDialog}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              <Clock className="h-4 w-4" />
              <span>Update Status</span>
            </Button>
          )}

          {balanceDue > 0 && (
            <Button
              onClick={openPaymentDialog}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
            >
              <CreditCard className="h-4 w-4" />
              <span>Catat Bayar</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3 no-print">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Summary & Items */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg font-bold text-slate-800">Detail Transaksi</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid gap-6 sm:grid-cols-2 mb-6 text-sm">
                <div className="space-y-1">
                  <div className="text-slate-400 font-medium">Nama Pelanggan:</div>
                  <div className="font-semibold text-slate-700">{order.customer_name}</div>
                  <div className="text-slate-500">{order.customer_phone}</div>
                </div>
                <div className="space-y-1 sm:text-right">
                  <div className="text-slate-400 font-medium">Informasi Status:</div>
                  <div className="flex sm:justify-end gap-1.5">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadge(order.status)}`}>
                      Cucian: {order.status}
                    </span>
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getPaymentBadge(order.payment_status)}`}>
                      Bayar: {order.payment_status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 pt-1">Dibuat oleh: {order.creator_name}</div>
                </div>
              </div>

              {/* Items List */}
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead>Nama Layanan</TableHead>
                      <TableHead>Kuantitas</TableHead>
                      <TableHead>Harga Satuan</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-slate-700">{item.service_name}</TableCell>
                        <TableCell className="font-medium text-slate-600">
                          {item.quantity} {item.unit}
                        </TableCell>
                        <TableCell className="text-slate-600 font-medium">
                          {formatRupiah(item.unit_price)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-slate-800">
                          {formatRupiah(item.subtotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-6 flex flex-col items-end gap-1.5 border-t border-slate-100 pt-4 text-sm font-medium">
                <div className="flex w-64 justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex w-64 justify-between text-red-500">
                    <span>Diskon:</span>
                    <span>- {formatRupiah(order.discount)}</span>
                  </div>
                )}
                <div className="flex w-64 justify-between text-base font-bold text-slate-800 border-t border-slate-200 pt-2">
                  <span>Total Tagihan:</span>
                  <span>{formatRupiah(order.total)}</span>
                </div>
                <div className="flex w-64 justify-between text-sm font-semibold text-emerald-600">
                  <span>Total Terbayar:</span>
                  <span>{formatRupiah(totalPaid)}</span>
                </div>
                <div className="flex w-64 justify-between text-sm font-bold text-red-600 border-t border-slate-100 pt-1">
                  <span>Sisa Tagihan:</span>
                  <span>{formatRupiah(balanceDue)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg font-bold text-slate-800">Riwayat Pembayaran</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {paymentsLoading ? (
                <div className="h-12 flex items-center justify-center">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent"></div>
                </div>
              ) : !payments || payments.length === 0 ? (
                <div className="text-center py-6 text-sm text-slate-400 font-medium">
                  Belum ada catatan pembayaran untuk invoice ini.
                </div>
              ) : (
                <div className="overflow-x-auto border rounded-md">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead>Tanggal Bayar</TableHead>
                        <TableHead>Metode</TableHead>
                        <TableHead>Diterima Oleh</TableHead>
                        <TableHead>Referensi</TableHead>
                        <TableHead className="text-right">Nominal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="text-xs text-slate-500 font-medium">
                            {formatIndoDate(p.paid_at)}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-600">{p.payment_method}</TableCell>
                          <TableCell className="text-slate-600 text-sm font-medium">{p.receiver_name}</TableCell>
                          <TableCell className="text-slate-400 text-xs italic">{p.reference_no || "-"}</TableCell>
                          <TableCell className="text-right font-bold text-slate-700">
                            {formatRupiah(p.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Side Details / Timeline */}
        <div className="space-y-6">
          {/* Metadata Card */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b bg-slate-50">
              <CardTitle className="text-sm font-bold text-slate-700">Metrik Waktu</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <Calendar className="h-4 w-4 text-blue-500" />
                <div>
                  <span className="font-medium text-xs text-slate-400 block">Tanggal Masuk</span>
                  <span className="font-semibold">{formatIndoDate(order.received_at)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-slate-600 border-t pt-3">
                <Clock className="h-4 w-4 text-orange-500" />
                <div>
                  <span className="font-medium text-xs text-slate-400 block">Estimasi Selesai</span>
                  <span className="font-semibold">{formatIndoDate(order.estimated_finished_at)}</span>
                </div>
              </div>
              {order.finished_at && (
                <div className="flex items-center gap-2 text-slate-600 border-t pt-3">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <div>
                    <span className="font-medium text-xs text-slate-400 block">Tanggal Selesai</span>
                    <span className="font-semibold">{formatIndoDate(order.finished_at)}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Status Timeline */}
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-bold text-slate-800">Riwayat Perubahan Status</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="relative pl-6 border-l-2 border-slate-200 space-y-6">
                {order.histories.map((hist) => (
                  <div key={hist.id} className="relative">
                    {/* Circle bullet */}
                    <span className="absolute -left-[31px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 border-4 border-white"></span>
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-bold text-slate-700">{hist.new_status}</span>
                        {hist.previous_status && (
                          <span className="text-slate-400 text-xs">
                            (dari {hist.previous_status})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {formatIndoDate(hist.created_at)} • oleh {hist.changer_name}
                      </p>
                      {hist.notes && (
                        <p className="text-slate-500 text-xs italic bg-slate-50 p-2 rounded">
                          &ldquo;{hist.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Receipt Preview & Thermal styling template */}
      <Dialog open={receiptDialogOpen} onOpenChange={setReceiptDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader className="no-print">
            <DialogTitle>Struk Thermal Laundry</DialogTitle>
            <DialogDescription>
              Pilih ukuran kertas struk Anda di bawah ini dan lakukan cetak.
            </DialogDescription>
          </DialogHeader>

          {/* Size Selector */}
          <div className="flex gap-2 mb-4 no-print">
            <Button
              variant={receiptSize === "58mm" ? "default" : "outline"}
              onClick={() => setReceiptSize("58mm")}
              className="flex-1"
            >
              58mm (Kecil)
            </Button>
            <Button
              variant={receiptSize === "80mm" ? "default" : "outline"}
              onClick={() => setReceiptSize("80mm")}
              className="flex-1"
            >
              80mm (Lebar)
            </Button>
          </div>

          {/* Thermal Receipt Layout */}
          <div className="border border-slate-200 p-4 bg-slate-50 rounded flex justify-center no-print">
            <div
              className={`bg-white text-slate-800 p-4 shadow-sm border font-mono text-xs ${
                receiptSize === "58mm" ? "w-[58mm]" : "w-[80mm]"
              }`}
            >
              <div className="text-center font-bold text-sm uppercase">LAUNDRY MONOLITH</div>
              <div className="text-center text-[10px] text-slate-500">Jl. Mawar No. 10, Jakarta</div>
              <div className="text-center text-[10px] text-slate-500">WA: 081234567890</div>
              <div className="border-t border-dashed my-2"></div>

              <div className="space-y-0.5 text-[10px]">
                <div>No. Invoice: {order.invoice_number}</div>
                <div>Tanggal: {formatIndoDateOnly(order.created_at)}</div>
                <div>Kasir: {order.creator_name}</div>
                <div>Pelanggan: {order.customer_name}</div>
              </div>
              <div className="border-t border-dashed my-2"></div>

              <table className="w-full text-[10px] table-fixed">
                <thead>
                  <tr className="border-b border-dashed">
                    <th className="text-left w-1/2">Item</th>
                    <th className="text-center w-1/4">Qty</th>
                    <th className="text-right w-1/4">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="truncate">{item.service_name}</td>
                      <td className="text-center">
                        {item.quantity}
                      </td>
                      <td className="text-right">{formatRupiah(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="border-t border-dashed my-2"></div>

              <div className="space-y-0.5 text-[10px] font-semibold">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-red-500">
                    <span>Diskon:</span>
                    <span>- {formatRupiah(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Total Tagihan:</span>
                  <span>{formatRupiah(order.total)}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>Total Bayar:</span>
                  <span>{formatRupiah(totalPaid)}</span>
                </div>
                {balanceDue > 0 && (
                  <div className="flex justify-between text-red-600">
                    <span>Sisa Tagihan:</span>
                    <span>{formatRupiah(balanceDue)}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed my-2"></div>
              <div className="text-center text-[10px] uppercase font-bold">
                {order.payment_status === "PAID" ? "Lunas" : "Belum Lunas"}
              </div>
              <div className="border-t border-dashed my-2"></div>
              <div className="text-center text-[9px] text-slate-500">
                Terima kasih atas kepercayaan Anda!
              </div>
            </div>
          </div>

          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setReceiptDialogOpen(false)}>
              Tutup
            </Button>
            <Button onClick={handlePrint} className="bg-blue-600 hover:bg-blue-500 text-white font-medium">
              Cetak Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden container actually rendered during print command */}
      <div id="print-receipt-content" className="hidden">
        <div className="text-center font-bold text-xs uppercase">LAUNDRY MONOLITH</div>
        <div className="text-center text-[9px]">Jl. Mawar No. 10, Jakarta</div>
        <div className="text-center text-[9px]">WA: 081234567890</div>
        <div>------------------------------------</div>
        <div className="space-y-0.5 text-[9px]">
          <div>Invoice: {order.invoice_number}</div>
          <div>Tanggal: {formatIndoDateOnly(order.created_at)}</div>
          <div>Kasir: {order.creator_name}</div>
          <div>Pelanggan: {order.customer_name}</div>
        </div>
        <div>------------------------------------</div>
        <table className="w-full text-[9px]">
          <thead>
            <tr>
              <th className="text-left">Item</th>
              <th className="text-center">Qty</th>
              <th className="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>{item.service_name}</td>
                <td className="text-center">{item.quantity}</td>
                <td className="text-right">{formatRupiah(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div>------------------------------------</div>
        <div className="space-y-0.5 text-[9px] font-semibold">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span>{formatRupiah(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span>Diskon:</span>
              <span>- {formatRupiah(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold">
            <span>Total:</span>
            <span>{formatRupiah(order.total)}</span>
          </div>
          <div className="flex justify-between">
            <span>Terbayar:</span>
            <span>{formatRupiah(totalPaid)}</span>
          </div>
          {balanceDue > 0 && (
            <div className="flex justify-between">
              <span>Sisa:</span>
              <span>{formatRupiah(balanceDue)}</span>
            </div>
          )}
        </div>
        <div>------------------------------------</div>
        <div className="text-center font-bold text-[10px]">
          {order.payment_status === "PAID" ? "LUNAS" : "BELUM LUNAS"}
        </div>
        <div>------------------------------------</div>
        <div className="text-center text-[8px]">
          Terima kasih atas kunjungan Anda!
        </div>
      </div>

      {/* Update Status Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1">
              <Clock className="h-5 w-5 text-blue-500" />
              <span>Update Status Cucian</span>
            </DialogTitle>
            <DialogDescription>
              Ubah status pengerjaan cucian pelanggan untuk invoice ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStatusSubmit((data) => updateStatusMutation.mutate(data))}>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="status">Pilih Status Baru</Label>
                <Select
                  value={selectedStatus}
                  onValueChange={(val: any) => setStatusVal("status", val || "")}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Pilih status..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RECEIVED">RECEIVED (Diterima)</SelectItem>
                    <SelectItem value="WASHING">WASHING (Dicuci)</SelectItem>
                    <SelectItem value="DRYING">DRYING (Dikeringkan)</SelectItem>
                    <SelectItem value="IRONING">IRONING (Disetrika)</SelectItem>
                    <SelectItem value="READY_FOR_PICKUP">READY (Siap Diambil)</SelectItem>
                    <SelectItem value="COMPLETED">COMPLETED (Selesai/Diambil)</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED (Batal)</SelectItem>
                  </SelectContent>
                </Select>
                {statusErrors.status && (
                  <p className="text-xs font-medium text-red-500">{String(statusErrors.status.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="status_notes">Catatan Perubahan (Opsional)</Label>
                <Input
                  id="status_notes"
                  type="text"
                  placeholder="Mesin cuci no. 2, pewangi ekstra"
                  {...regStatus("notes")}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStatusDialogOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={updateStatusMutation.isPending}
                className="bg-blue-600 hover:bg-blue-500 text-white font-medium"
              >
                {updateStatusMutation.isPending ? "Menyimpan..." : "Update Status"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1">
              <CreditCard className="h-5 w-5 text-emerald-500" />
              <span>Catat Pembayaran Baru</span>
            </DialogTitle>
            <DialogDescription>
              Catat transaksi pembayaran cicilan atau pelunasan dari pelanggan. Sisa tagihan:{" "}
              <span className="font-bold text-red-600">{formatRupiah(balanceDue)}</span>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePaymentSubmit((data) => addPaymentMutation.mutate(data))}>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="pay_amount">Jumlah Bayar (Rp)</Label>
                <Input
                  id="pay_amount"
                  type="number"
                  placeholder="Nominal bayar"
                  {...regPayment("amount")}
                />
                {paymentErrors.amount && (
                  <p className="text-xs font-medium text-red-500">{String(paymentErrors.amount.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="pay_method">Metode Pembayaran</Label>
                <Select
                  value={selectedMethod}
                  onValueChange={(val: any) => setPaymentVal("payment_method", val || "")}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Pilih metode..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">CASH (Tunai)</SelectItem>
                    <SelectItem value="TRANSFER">TRANSFER (Bank)</SelectItem>
                    <SelectItem value="QRIS">QRIS</SelectItem>
                  </SelectContent>
                </Select>
                {paymentErrors.payment_method && (
                  <p className="text-xs font-medium text-red-500">
                    {String(paymentErrors.payment_method.message)}
                  </p>
                )}
              </div>
              {(selectedMethod === "TRANSFER" || selectedMethod === "QRIS") && (
                <div className="space-y-1">
                  <Label htmlFor="ref_number">Nomor Referensi Transaksi</Label>
                  <Input
                    id="ref_number"
                    type="text"
                    placeholder="No. Transaksi / Kode transfer"
                    {...regPayment("reference_number")}
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="pay_notes">Catatan Pembayaran (Opsional)</Label>
                <Input
                  id="pay_notes"
                  type="text"
                  placeholder="Pembayaran lunas uang pas"
                  {...regPayment("notes")}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPaymentDialogOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={addPaymentMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
              >
                {addPaymentMutation.isPending ? "Memproses..." : "Catat Bayar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
