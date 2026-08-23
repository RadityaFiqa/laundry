"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDate } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { Search, Plus, Filter, Receipt } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface OrderItem {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  status: string;
  total: number;
  payment_status: string;
  created_at: string;
}

export default function OrdersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [paymentStatus, setPaymentStatus] = useState("ALL");
  const [page, setPage] = useState(1);

  // Fetch orders
  const { data, isLoading } = useQuery<{ items: OrderItem[]; total_pages: number }>({
    queryKey: ["orders", search, status, paymentStatus, page],
    queryFn: async () => {
      const response = await api.get(`/orders`, {
        params: {
          search,
          status: status === "ALL" ? "" : status,
          payment_status: paymentStatus === "ALL" ? "" : paymentStatus,
          page,
          limit: 10,
        },
      });
      return response.data.data;
    },
  });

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

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Daftar Pesanan</h1>
          <p className="text-sm text-slate-500 font-semibold">Kelola dan pantau status cucian pelanggan.</p>
        </div>
        <Link href="/orders/new" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm">
            <Plus className="h-4.5 w-4.5" />
            <span>Transaksi Baru</span>
          </Button>
        </Link>
      </div>

      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="pb-3 border-b bg-slate-50">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md w-full">
              <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
              <Input
                type="text"
                placeholder="Cari invoice atau nama pelanggan..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9 bg-white"
              />
            </div>

            {/* Filter Group */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <Filter className="h-4 w-4" />
                <span>Filter</span>
              </div>

              {/* Status Filter */}
              <div className="w-full sm:w-44">
                <Select
                  value={status}
                  onValueChange={(val) => {
                    setStatus(val || "ALL");
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white font-semibold text-slate-700 h-10">
                    <SelectValue placeholder="Status cucian" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Cucian</SelectItem>
                    <SelectItem value="RECEIVED">RECEIVED (Diterima)</SelectItem>
                    <SelectItem value="WASHING">WASHING (Dicuci)</SelectItem>
                    <SelectItem value="DRYING">DRYING (Dikeringkan)</SelectItem>
                    <SelectItem value="IRONING">IRONING (Disetrika)</SelectItem>
                    <SelectItem value="READY_FOR_PICKUP">READY (Siap Diambil)</SelectItem>
                    <SelectItem value="COMPLETED">COMPLETED (Selesai)</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED (Batal)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Payment Filter */}
              <div className="w-full sm:w-44">
                <Select
                  value={paymentStatus}
                  onValueChange={(val) => {
                    setPaymentStatus(val || "ALL");
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white font-semibold text-slate-700 h-10">
                    <SelectValue placeholder="Status bayar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Pembayaran</SelectItem>
                    <SelectItem value="UNPAID">UNPAID (Belum Bayar)</SelectItem>
                    <SelectItem value="PARTIALLY_PAID">PARTIALLY (Cicil)</SelectItem>
                    <SelectItem value="PAID">PAID (Lunas)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-400 border-t-transparent"></div>
            </div>
          ) : !data?.items || data.items.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-slate-400">
              <Receipt className="h-12 w-12 mb-2" />
              <p className="text-sm font-bold">Tidak ada data pesanan ditemukan.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="font-bold text-slate-655">Invoice</TableHead>
                      <TableHead className="font-bold text-slate-655">Nama Pelanggan</TableHead>
                      <TableHead className="font-bold text-slate-655">Status Cucian</TableHead>
                      <TableHead className="font-bold text-slate-655">Pembayaran</TableHead>
                      <TableHead className="text-right font-bold text-slate-655">Total Tagihan</TableHead>
                      <TableHead className="font-bold text-slate-655">Tanggal Masuk</TableHead>
                      <TableHead className="text-right font-bold text-slate-655">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((order) => (
                      <TableRow key={order.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-bold text-slate-800">
                          {order.invoice_number}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-600">
                          <div>
                            <div className="font-bold text-slate-800">{order.customer_name}</div>
                            <div className="text-[10px] text-slate-400 font-semibold">{order.customer_phone}</div>
                          </div>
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
                        <TableCell className="font-bold text-slate-850 text-right">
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

              {/* Mobile Card List View */}
              <div className="space-y-3 md:hidden">
                {data.items.map((order) => (
                  <Link key={order.id} href={`/orders/${order.id}`} className="block">
                    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm hover:border-blue-150 transition active:bg-slate-50">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="font-bold text-slate-850 text-sm">{order.invoice_number}</span>
                        <span className="text-xs text-slate-400 font-semibold">{formatIndoDate(order.created_at)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-505 font-medium">
                        <span>Pelanggan:</span>
                        <span className="font-bold text-slate-700">{order.customer_name}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-505 font-medium">
                        <span>Telepon:</span>
                        <span className="font-semibold text-slate-600">{order.customer_phone}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-505 font-medium">
                        <span>Total Tagihan:</span>
                        <span className="font-bold text-slate-800">{formatRupiah(order.total)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadge(order.status)}`}>
                          Cucian: {order.status}
                        </span>
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getPaymentBadge(order.payment_status)}`}>
                          Bayar: {order.payment_status}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Pagination Controls */}
              {data && data.total_pages > 1 && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="font-semibold"
                  >
                    Sebelumnya
                  </Button>
                  <span className="text-sm font-semibold text-slate-600">
                    Halaman {page} dari {data?.total_pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= (data?.total_pages || 0)}
                    onClick={() => setPage(page + 1)}
                    className="font-semibold"
                  >
                    Selanjutnya
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
