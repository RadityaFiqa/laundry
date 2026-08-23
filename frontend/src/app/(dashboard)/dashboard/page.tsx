"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDate } from "@/lib/utils";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  AlertTriangle,
  Receipt,
  UserCheck,
  Plus,
  PlusCircle,
  Users,
  Settings,
  DollarSign,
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

interface DashboardStats {
  orders_today: number;
  orders_in_progress: number;
  orders_ready: number;
  completed_today: number;
  revenue_today: number;
  total_receivable: number;
}

interface OrderItem {
  id: string;
  invoice_number: string;
  customer_name: string;
  status: string;
  total: number;
  payment_status: string;
  created_at: string;
}

export default function DashboardPage() {
  const { user } = useAuth();

  // Fetch stats
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const response = await api.get("/reports/dashboard");
      return response.data.data;
    },
    refetchInterval: 10000,
  });

  // Fetch recent orders
  const { data: ordersData, isLoading: ordersLoading } = useQuery<{ items: OrderItem[] }>({
    queryKey: ["recent-orders"],
    queryFn: async () => {
      const response = await api.get("/orders?limit=5");
      return response.data.data;
    },
    refetchInterval: 10000,
  });

  const getStatusBadge = (status: string) => {
    const maps: Record<string, string> = {
      RECEIVED: "bg-blue-100 text-blue-800",
      WASHING: "bg-purple-100 text-purple-800",
      DRYING: "bg-yellow-100 text-yellow-800",
      IRONING: "bg-pink-100 text-pink-800",
      READY_FOR_PICKUP: "bg-indigo-100 text-indigo-800",
      COMPLETED: "bg-green-100 text-green-800",
      CANCELLED: "bg-red-100 text-red-800",
    };
    return maps[status] || "bg-slate-100 text-slate-800";
  };

  const getPaymentBadge = (status: string) => {
    const maps: Record<string, string> = {
      PAID: "bg-green-100 text-green-800",
      PARTIALLY_PAID: "bg-orange-100 text-orange-800",
      UNPAID: "bg-red-100 text-red-800",
    };
    return maps[status] || "bg-slate-100 text-slate-800";
  };

  const quickMenus = [
    {
      title: "Buat Transaksi",
      desc: "Buat pesanan laundry baru pelanggan",
      href: "/orders/new",
      icon: PlusCircle,
    },
    {
      title: "Daftar Pesanan",
      desc: "Lihat dan lacak status pesanan cucian",
      href: "/orders",
      icon: Receipt,
    },
    {
      title: "Data Pelanggan",
      desc: "Kelola data kontak & alamat pelanggan",
      href: "/customers",
      icon: Users,
    },
    {
      title: "Layanan & Harga",
      desc: "Ubah katalog menu layanan & harga",
      href: "/services",
      icon: Settings,
      role: "OWNER" as const,
    },
    {
      title: "Pembayaran",
      desc: "Catat transaksi pembayaran masuk",
      href: "/payments",
      icon: DollarSign,
    },
    {
      title: "Pengeluaran",
      desc: "Catat pengeluaran operasional toko",
      href: "/expenses",
      icon: DollarSign,
      role: "OWNER" as const,
    },
    {
      title: "Laporan Laba Rugi",
      desc: "Analisis keuangan & laba bersih bulanan",
      href: "/reports",
      icon: TrendingUp,
      role: "OWNER" as const,
    },
    {
      title: "Pengaturan Staf",
      desc: "Kelola akun pengguna karyawan kasir",
      href: "/settings",
      icon: UserCheck,
      role: "OWNER" as const,
    },
  ];

  const filteredQuickMenus = quickMenus.filter((menu) => {
    if (!menu.role) return true;
    return user?.role === menu.role;
  });

  return (
    <div className="space-y-8 font-sans">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Dashboard</h1>
          <p className="text-sm text-slate-500 font-semibold">Ringkasan operasional dan keuangan laundry hari ini.</p>
        </div>
        <Link href="/orders/new" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-sm">
            <Plus className="h-4.5 w-4.5" />
            <span>Transaksi Baru</span>
          </Button>
        </Link>
      </div>

      {/* Stats Cards Grid (Mobile-first responsive 2/3/6 columns) */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-3">Ringkasan Hari Ini</h2>
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pesanan Masuk</CardTitle>
              <Receipt className="h-4.5 w-4.5 text-blue-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-slate-800">
                {statsLoading ? "..." : stats?.orders_today}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Hari ini</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Dalam Proses</CardTitle>
              <Clock className="h-4.5 w-4.5 text-purple-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-slate-800">
                {statsLoading ? "..." : stats?.orders_in_progress}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Antrean cucian</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Siap Diambil</CardTitle>
              <CheckCircle className="h-4.5 w-4.5 text-indigo-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-slate-800">
                {statsLoading ? "..." : stats?.orders_ready}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Siap diserahkan</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Selesai</CardTitle>
              <CheckCircle className="h-4.5 w-4.5 text-green-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-slate-800">
                {statsLoading ? "..." : stats?.completed_today}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Diambil hari ini</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pendapatan</CardTitle>
              <TrendingUp className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-black text-slate-800 truncate">
                {statsLoading ? "..." : formatRupiah(stats?.revenue_today || 0)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Kas masuk hari ini</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Piutang Aktif</CardTitle>
              <AlertTriangle className="h-4.5 w-4.5 text-red-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-black text-slate-800 truncate">
                {statsLoading ? "..." : formatRupiah(stats?.total_receivable || 0)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Belum lunas</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Quick Access Menu Grid */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-3">Menu Akses Cepat</h2>
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredQuickMenus.map((menu) => {
            const Icon = menu.icon;
            return (
              <Link key={menu.href} href={menu.href} className="block">
                <Card className="hover:shadow-md hover:border-blue-300 transition duration-200 cursor-pointer h-full border-slate-200 bg-white">
                  <CardHeader className="flex flex-row items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-sm font-bold text-slate-800 leading-tight">
                      {menu.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-slate-400 font-medium line-clamp-2">
                      {menu.desc}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Orders Section */}
      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
          <CardTitle className="text-lg font-bold text-slate-800">Pesanan Terbaru</CardTitle>
          <Link href="/orders">
            <Button variant="ghost" className="text-sm font-semibold text-blue-600 hover:text-blue-500 hover:bg-slate-50">
              Lihat Semua
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="pt-6">
          {ordersLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-400 border-t-transparent"></div>
            </div>
          ) : !ordersData?.items || ordersData.items.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-slate-400">
              <Receipt className="h-10 w-10 mb-2" />
              <p className="text-sm">Belum ada pesanan terdaftar hari ini.</p>
            </div>
          ) : (
            <>
              {/* Desktop Table (hidden on mobile, visible on md+) */}
              <div className="hidden md:block overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="font-bold text-slate-650">Invoice</TableHead>
                      <TableHead className="font-bold text-slate-650">Pelanggan</TableHead>
                      <TableHead className="font-bold text-slate-650">Status Cucian</TableHead>
                      <TableHead className="font-bold text-slate-650">Pembayaran</TableHead>
                      <TableHead className="font-bold text-slate-650 text-right">Total Tagihan</TableHead>
                      <TableHead className="font-bold text-slate-650">Tanggal Masuk</TableHead>
                      <TableHead className="font-bold text-slate-650 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordersData.items.map((order) => (
                      <TableRow key={order.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-bold text-slate-800">
                          {order.invoice_number}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-600">
                          {order.customer_name}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${getStatusBadge(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${getPaymentBadge(
                              order.payment_status
                            )}`}
                          >
                            {order.payment_status}
                          </span>
                        </TableCell>
                        <TableCell className="font-bold text-slate-800 text-right">
                          {formatRupiah(order.total)}
                        </TableCell>
                        <TableCell className="text-slate-500 font-semibold text-xs">
                          {formatIndoDate(order.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/orders/${order.id}`}>
                            <Button variant="outline" size="sm" className="font-bold">
                              Detail
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card List (visible on mobile, hidden on md+) */}
              <div className="space-y-3 md:hidden">
                {ordersData.items.map((order) => (
                  <Link key={order.id} href={`/orders/${order.id}`} className="block">
                    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm hover:border-blue-150 transition active:bg-slate-50">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 text-sm">{order.invoice_number}</span>
                        <span className="text-slate-400 text-xs font-medium">{formatIndoDate(order.created_at)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400 font-semibold">Pelanggan:</span>
                        <span className="text-sm font-bold text-slate-700">{order.customer_name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400 font-semibold">Total:</span>
                        <span className="text-sm font-black text-slate-800">{formatRupiah(order.total)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadge(order.status)}`}>
                          {order.status}
                        </span>
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getPaymentBadge(order.payment_status)}`}>
                          {order.payment_status}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
