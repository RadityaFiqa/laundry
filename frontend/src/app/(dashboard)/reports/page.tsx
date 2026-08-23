"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDateOnly } from "@/lib/utils";
import AuthGuard from "@/components/AuthGuard";
import { useState } from "react";
import { TrendingUp, Calendar as CalendarIcon, CalendarRange, Landmark, Download } from "lucide-react";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

interface DailyRow {
  report_date: string;
  total_orders: number;
  total_sales: number;
  total_payments: number;
  total_expenses: number;
  net_profit: number;
}

interface MonthlyRow {
  report_month: string;
  total_orders: number;
  total_sales: number;
  total_payments: number;
  total_expenses: number;
  net_profit: number;
}

export default function ReportsPage() {
  const [reportType, setReportType] = useState<"daily" | "monthly">("daily");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });

  // Fetch report
  const { data, isLoading } = useQuery<any[]>({
    queryKey: ["reports", reportType, startDate, endDate],
    queryFn: async () => {
      const endpoint = reportType === "daily" ? "/reports/daily" : "/reports/monthly";
      const response = await api.get(endpoint, {
        params: { start_date: startDate, end_date: endDate },
      });
      return response.data.data;
    },
  });

  // Calculate totals
  const totalOrders = data?.reduce((acc, curr) => acc + Number(curr.total_orders || 0), 0) || 0;
  const totalSales = data?.reduce((acc, curr) => acc + Number(curr.total_sales || 0), 0) || 0;
  const totalPayments = data?.reduce((acc, curr) => acc + Number(curr.total_payments || 0), 0) || 0;
  const totalExpenses = data?.reduce((acc, curr) => acc + Number(curr.total_expenses || 0), 0) || 0;
  const totalNetProfit = totalPayments - totalExpenses; // Cash basis: payments - expenses

  return (
    <AuthGuard requiredRole="OWNER">
      <div className="space-y-6 font-sans">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Laporan Laba Rugi</h1>
            <p className="text-sm text-slate-500 font-semibold">Analisis laba bersih, omset, pembayaran, dan pengeluaran.</p>
          </div>
        </div>

        {/* Filter controls */}
        <Card className="shadow-sm border-slate-200 bg-white">
          <CardHeader className="pb-3 border-b bg-slate-50">
            <CardTitle className="text-sm font-bold text-slate-700">Filter Laporan</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1 space-y-1.5">
              <Label className="font-bold text-slate-700">Tipe Laporan</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={reportType === "daily" ? "default" : "outline"}
                  onClick={() => setReportType("daily")}
                  className="flex-1 font-bold text-xs sm:text-sm h-10"
                >
                  <CalendarIcon className="mr-1.5 h-4 w-4 shrink-0" />
                  Harian
                </Button>
                <Button
                  type="button"
                  variant={reportType === "monthly" ? "default" : "outline"}
                  onClick={() => setReportType("monthly")}
                  className="flex-1 font-bold text-xs sm:text-sm h-10"
                >
                  <CalendarRange className="mr-1.5 h-4 w-4 shrink-0" />
                  Bulanan
                </Button>
              </div>
            </div>

            {/* Date Pickers */}
            <div className="flex-1 space-y-1.5">
              <Label className="font-bold text-slate-700">Tanggal Mulai</Label>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-semibold border-slate-200 bg-white h-10 px-3"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-slate-400 shrink-0" />
                      {startDate ? (
                        format(new Date(startDate), "dd MMMM yyyy", { locale: localeID })
                      ) : (
                        <span>Pilih tanggal...</span>
                      )}
                    </Button>
                  }
                />
                <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-md" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate ? new Date(startDate) : undefined}
                    onSelect={(date) => {
                      if (date) {
                        const yyyy = date.getFullYear();
                        const mm = String(date.getMonth() + 1).padStart(2, "0");
                        const dd = String(date.getDate()).padStart(2, "0");
                        setStartDate(`${yyyy}-${mm}-${dd}`);
                      }
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex-1 space-y-1.5">
              <Label className="font-bold text-slate-700">Tanggal Akhir</Label>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-semibold border-slate-200 bg-white h-10 px-3"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-slate-400 shrink-0" />
                      {endDate ? (
                        format(new Date(endDate), "dd MMMM yyyy", { locale: localeID })
                      ) : (
                        <span>Pilih tanggal...</span>
                      )}
                    </Button>
                  }
                />
                <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-md" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate ? new Date(endDate) : undefined}
                    onSelect={(date) => {
                      if (date) {
                        const yyyy = date.getFullYear();
                        const mm = String(date.getMonth() + 1).padStart(2, "0");
                        const dd = String(date.getDate()).padStart(2, "0");
                        setEndDate(`${yyyy}-${mm}-${dd}`);
                      }
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>

        {/* Aggregated Summaries Grid */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Omset Penjualan</CardTitle>
              <TrendingUp className="h-4.5 w-4.5 text-blue-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-black text-slate-800">
                {isLoading ? "..." : formatRupiah(totalSales)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Total nilai order dibuat (akrual)</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pendapatan Riil (Kas)</CardTitle>
              <Landmark className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-black text-emerald-600">
                {isLoading ? "..." : formatRupiah(totalPayments)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Total pembayaran masuk diterima</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Biaya Pengeluaran</CardTitle>
              <TrendingUp className="h-4.5 w-4.5 text-red-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-black text-red-600">
                {isLoading ? "..." : formatRupiah(totalExpenses)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Total operational belanja keluar</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">Laba Bersih</CardTitle>
              <TrendingUp className="h-4.5 w-4.5 text-indigo-500 shrink-0" />
            </CardHeader>
            <CardContent>
              <div className={cn("text-lg sm:text-2xl font-black mt-0.5", totalNetProfit >= 0 ? "text-emerald-600" : "text-red-600")}>
                {isLoading ? "..." : formatRupiah(totalNetProfit)}
              </div>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Uang Masuk - Pengeluaran (Cash)</p>
            </CardContent>
          </Card>
        </div>

        {/* Data Table */}
        <Card className="shadow-sm border-slate-200 bg-white">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-base font-bold text-slate-800">Tabel Rincian Laporan</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-400 border-t-transparent"></div>
              </div>
            ) : !data || data.length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-bold text-sm">
                Tidak ada data pengerjaan pada rentang waktu ini.
              </div>
            ) : (
              <>
                {/* Desktop view */}
                <div className="hidden md:block overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="font-bold text-slate-650">Periode</TableHead>
                        <TableHead className="text-center font-bold text-slate-650">Total Order</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Penjualan (Omset)</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Uang Masuk (Kas)</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Pengeluaran</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Laba Bersih</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.map((row, idx) => {
                        const period = reportType === "daily" ? formatIndoDateOnly(row.report_date) : row.report_month;
                        const profit = Number(row.total_payments || 0) - Number(row.total_expenses || 0);

                        return (
                          <TableRow key={idx} className="hover:bg-slate-50/80">
                            <TableCell className="font-bold text-slate-700">{period}</TableCell>
                            <TableCell className="text-center font-semibold text-slate-600">
                              {row.total_orders}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-slate-600">
                              {formatRupiah(row.total_sales)}
                            </TableCell>
                            <TableCell className="text-right font-bold text-emerald-600">
                              {formatRupiah(row.total_payments)}
                            </TableCell>
                            <TableCell className="text-right font-bold text-red-500">
                              {formatRupiah(row.total_expenses)}
                            </TableCell>
                            <TableCell className={cn("text-right font-black", profit >= 0 ? "text-emerald-600" : "text-red-500")}>
                              {formatRupiah(profit)}
                            </TableCell>
                          </TableRow>
                        );
                      })}

                      {/* Table Totals Row */}
                      <TableRow className="bg-slate-100 font-bold hover:bg-slate-100 border-t-2">
                        <TableCell className="font-extrabold text-slate-800">TOTAL RINGKASAN</TableCell>
                        <TableCell className="text-center font-extrabold text-slate-800">{totalOrders}</TableCell>
                        <TableCell className="text-right font-extrabold text-slate-700">{formatRupiah(totalSales)}</TableCell>
                        <TableCell className="text-right font-extrabold text-emerald-600">{formatRupiah(totalPayments)}</TableCell>
                        <TableCell className="text-right font-extrabold text-red-500">{formatRupiah(totalExpenses)}</TableCell>
                        <TableCell className={cn("text-right font-black", totalNetProfit >= 0 ? "text-emerald-600" : "text-red-500")}>
                          {formatRupiah(totalNetProfit)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Card List */}
                <div className="space-y-4 md:hidden">
                  {data.map((row, idx) => {
                    const period = reportType === "daily" ? formatIndoDateOnly(row.report_date) : row.report_month;
                    const profit = Number(row.total_payments || 0) - Number(row.total_expenses || 0);

                    return (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                        <div className="flex items-center justify-between border-b pb-2">
                          <span className="font-bold text-slate-800 text-sm">{period}</span>
                          <span className="text-xs text-slate-400 font-semibold">{row.total_orders} Orders</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500 font-medium">
                          <span>Penjualan:</span>
                          <span className="font-semibold text-slate-700">{formatRupiah(row.total_sales)}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500 font-medium">
                          <span>Uang Masuk:</span>
                          <span className="font-bold text-emerald-650">{formatRupiah(row.total_payments)}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500 font-medium">
                          <span>Pengeluaran:</span>
                          <span className="font-bold text-red-500">{formatRupiah(row.total_expenses)}</span>
                        </div>
                        <div className="flex justify-between text-sm border-t pt-2 font-bold">
                          <span>Laba Bersih:</span>
                          <span className={profit >= 0 ? "text-emerald-600" : "text-red-500"}>{formatRupiah(profit)}</span>
                        </div>
                      </div>
                    );
                  })}

                  <div className="rounded-lg bg-slate-100 p-4 border border-slate-200 font-bold space-y-2">
                    <div className="text-xs text-slate-500 font-bold uppercase tracking-wider border-b pb-1">Total Ringkasan</div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Total Order:</span>
                      <span>{totalOrders}</span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Total Penjualan:</span>
                      <span>{formatRupiah(totalSales)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Total Uang Masuk:</span>
                      <span>{formatRupiah(totalPayments)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Total Pengeluaran:</span>
                      <span>{formatRupiah(totalExpenses)}</span>
                    </div>
                    <div className="flex justify-between text-sm border-t pt-2 font-extrabold text-slate-800">
                      <span>Total Laba Bersih:</span>
                      <span className={totalNetProfit >= 0 ? "text-emerald-600" : "text-red-500"}>{formatRupiah(totalNetProfit)}</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthGuard>
  );
}
