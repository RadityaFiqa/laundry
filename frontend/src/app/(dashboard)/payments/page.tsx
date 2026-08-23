"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDate } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { Search, DollarSign } from "lucide-react";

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PaymentItem {
  id: string;
  order_id: string;
  invoice_number: string;
  customer_name: string;
  amount: number;
  payment_method: string;
  paid_at: string;
  receiver_name: string;
  reference_no?: string;
  notes?: string;
}

export default function PaymentsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Fetch payments
  const { data, isLoading } = useQuery<{ items: PaymentItem[]; total_pages: number }>({
    queryKey: ["payments-all", search, page],
    queryFn: async () => {
      const response = await api.get(`/payments`, {
        params: { page, limit: 10 },
      });
      return response.data.data;
    },
  });

  const filteredItems = data?.items?.filter(
    (p) =>
      p.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
      p.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      p.payment_method.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6 font-sans">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Riwayat Pembayaran</h1>
        <p className="text-sm text-slate-500 font-semibold">Pantau dan kelola seluruh riwayat transaksi pembayaran masuk.</p>
      </div>

      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="pb-3 border-b bg-slate-50">
          <div className="flex max-w-sm items-center gap-2">
            <div className="relative w-full">
              <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
              <Input
                type="text"
                placeholder="Filter invoice atau pelanggan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-white"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-400 border-t-transparent"></div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-slate-400">
              <DollarSign className="h-12 w-12 mb-2" />
              <p className="text-sm font-bold">Belum ada transaksi pembayaran.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="font-bold text-slate-655">Invoice</TableHead>
                      <TableHead className="font-bold text-slate-655">Nama Pelanggan</TableHead>
                      <TableHead className="font-bold text-slate-655">Metode</TableHead>
                      <TableHead className="font-bold text-slate-655">Tanggal Bayar</TableHead>
                      <TableHead className="font-bold text-slate-655">Kasir Penerima</TableHead>
                      <TableHead className="font-bold text-slate-655">Referensi / Catatan</TableHead>
                      <TableHead className="text-right font-bold text-slate-655">Nominal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((p) => (
                      <TableRow key={p.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-bold text-slate-800">
                          <Link href={`/orders/${p.order_id}`} className="hover:underline text-blue-600">
                            {p.invoice_number}
                          </Link>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-600">{p.customer_name}</TableCell>
                        <TableCell className="font-semibold text-slate-600">{p.payment_method}</TableCell>
                        <TableCell className="text-slate-500 font-semibold text-xs">{formatIndoDate(p.paid_at)}</TableCell>
                        <TableCell className="text-slate-600 text-sm font-semibold">{p.receiver_name}</TableCell>
                        <TableCell className="text-slate-400 text-xs italic">
                          {p.reference_no ? `Ref: ${p.reference_no}` : ""}
                          {p.reference_no && p.notes ? " | " : ""}
                          {p.notes || "-"}
                        </TableCell>
                        <TableCell className="text-right font-bold text-emerald-600">
                          {formatRupiah(p.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card List View */}
              <div className="space-y-3 md:hidden">
                {filteredItems.map((p) => (
                  <div key={p.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between border-b pb-2">
                      <Link href={`/orders/${p.order_id}`} className="font-bold text-blue-600 text-sm hover:underline">
                        {p.invoice_number}
                      </Link>
                      <span className="text-xs text-slate-400 font-semibold">{formatIndoDate(p.paid_at)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Pelanggan:</span>
                      <span className="font-bold text-slate-700">{p.customer_name}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Metode:</span>
                      <span className="font-bold text-slate-600">{p.payment_method}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Penerima:</span>
                      <span className="font-semibold text-slate-600">{p.receiver_name}</span>
                    </div>
                    {p.notes && (
                      <div className="text-xs text-slate-400 italic bg-slate-50 p-2 rounded">
                        &ldquo;{p.notes}&rdquo;
                      </div>
                    )}
                    <div className="flex justify-between text-sm border-t pt-2 font-black text-emerald-650">
                      <span>Nominal:</span>
                      <span>{formatRupiah(p.amount)}</span>
                    </div>
                  </div>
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
