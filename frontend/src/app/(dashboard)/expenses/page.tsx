"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah, formatIndoDateOnly } from "@/lib/utils";
import AuthGuard from "@/components/AuthGuard";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState } from "react";
import { Search, Plus, Edit, Trash2, DollarSign, Wallet, Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import { cn } from "@/lib/utils";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

interface ExpenseItem {
  id: string;
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  creator_name: string;
  created_at: string;
}

const expenseSchema = zod.object({
  category: zod.string().min(1, "Kategori wajib diisi"),
  description: zod.string().min(1, "Deskripsi pengeluaran wajib diisi"),
  amount: zod.preprocess(
    (val) => Number(val),
    zod.number().min(100, "Nominal minimal Rp 100").positive()
  ),
  expense_date: zod.string().min(1, "Tanggal pengeluaran wajib dipilih"),
});

export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<ExpenseItem | null>(null);

  // Fetch expenses
  const { data, isLoading } = useQuery<{ items: ExpenseItem[]; total_pages: number }>({
    queryKey: ["expenses", search, page],
    queryFn: async () => {
      const response = await api.get(`/expenses`, {
        params: { page, limit: 10 },
      });
      return response.data.data;
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(expenseSchema) as any,
  });

  const watchCategory = watch("category");
  const watchExpenseDate = watch("expense_date");

  // Open add modal
  const handleAddOpen = () => {
    setSelectedExpense(null);
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    reset({
      category: "OPERATIONAL",
      description: "",
      amount: 0,
      expense_date: `${yyyy}-${mm}-${dd}`,
    });
    setDialogOpen(true);
  };

  // Open edit modal
  const handleEditOpen = (exp: ExpenseItem) => {
    setSelectedExpense(exp);
    reset({
      category: exp.category,
      description: exp.description,
      amount: exp.amount,
      expense_date: exp.expense_date.split("T")[0],
    });
    setDialogOpen(true);
  };

  // Open delete confirm modal
  const handleDeleteOpen = (exp: ExpenseItem) => {
    setSelectedExpense(exp);
    setDeleteDialogOpen(true);
  };

  // Mutate create or update
  const saveMutation = useMutation({
    mutationFn: async (formData: any) => {
      const payload = {
        ...formData,
        expense_date: new Date(formData.expense_date).toISOString(),
      };

      if (selectedExpense) {
        // Edit mode
        const response = await api.put(`/expenses/${selectedExpense.id}`, payload);
        return response.data.data;
      } else {
        // Create mode
        const response = await api.post(`/expenses`, payload);
        return response.data.data;
      }
    },
    onSuccess: () => {
      toast.success(selectedExpense ? "Pengeluaran diperbarui!" : "Pengeluaran dicatat!");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal menyimpan pengeluaran");
    },
  });

  // Mutate delete
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/expenses/${id}`);
    },
    onSuccess: () => {
      toast.success("Pengeluaran berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      setDeleteDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal menghapus");
    },
  });

  const onSubmit = (formData: any) => {
    saveMutation.mutate(formData);
  };

  // Filter items locally based on search
  const filteredItems = data?.items?.filter(
    (exp) =>
      exp.description.toLowerCase().includes(search.toLowerCase()) ||
      exp.category.toLowerCase().includes(search.toLowerCase())
  ) || [];

  const totalAmount = filteredItems.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <AuthGuard requiredRole="OWNER">
      <div className="space-y-6 font-sans">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Pengeluaran Toko</h1>
            <p className="text-sm text-slate-500 font-semibold">Kelola dan catat biaya operasional atau pengeluaran laundry.</p>
          </div>
          <Button onClick={handleAddOpen} className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm w-full sm:w-auto">
            <Plus className="h-4.5 w-4.5" />
            <span>Catat Pengeluaran</span>
          </Button>
        </div>

        {/* Total Card */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-bold text-slate-500">Total Pengeluaran Halaman Ini</CardTitle>
              <Wallet className="h-5 w-5 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">
                {isLoading ? "..." : formatRupiah(totalAmount)}
              </div>
              <p className="text-xs text-slate-400 font-medium mt-1">Total belanja operasional terdaftar di bawah.</p>
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-sm border-slate-200 bg-white">
          <CardHeader className="pb-3 border-b bg-slate-50">
            <div className="flex max-w-sm items-center gap-2">
              <div className="relative w-full">
                <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Cari deskripsi atau kategori..."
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
                <p className="text-sm font-bold">Belum ada catatan pengeluaran.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="font-bold text-slate-650">Kategori</TableHead>
                        <TableHead className="font-bold text-slate-650">Deskripsi Pengeluaran</TableHead>
                        <TableHead className="font-bold text-slate-650">Tanggal Pengeluaran</TableHead>
                        <TableHead className="font-bold text-slate-650">Dicatat Oleh</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Nominal</TableHead>
                        <TableHead className="text-right font-bold text-slate-650">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredItems.map((exp) => (
                        <TableRow key={exp.id} className="hover:bg-slate-50/80">
                          <TableCell className="font-bold text-slate-700">{exp.category}</TableCell>
                          <TableCell className="font-medium text-slate-600">{exp.description}</TableCell>
                          <TableCell className="text-xs text-slate-500 font-semibold">
                            {formatIndoDateOnly(exp.expense_date)}
                          </TableCell>
                          <TableCell className="text-slate-600 text-sm font-semibold">{exp.creator_name}</TableCell>
                          <TableCell className="text-right font-bold text-red-600">
                            {formatRupiah(exp.amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditOpen(exp)}
                                className="h-8 w-8 text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteOpen(exp)}
                                className="h-8 w-8 text-red-600 hover:text-red-500 hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Card List View */}
                <div className="space-y-3 md:hidden">
                  {filteredItems.map((exp) => (
                    <div key={exp.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="font-bold text-slate-800 text-sm">{exp.category}</span>
                        <span className="text-xs text-slate-400 font-semibold">{formatIndoDateOnly(exp.expense_date)}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-600">{exp.description}</div>
                      <div className="flex justify-between text-xs text-slate-500 font-medium">
                        <span>Dicatat oleh:</span>
                        <span>{exp.creator_name}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-base font-black text-red-600">{formatRupiah(exp.amount)}</span>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditOpen(exp)}
                            className="h-8 text-xs font-semibold text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                          >
                            Ubah
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteOpen(exp)}
                            className="h-8 text-xs font-semibold text-red-650 hover:text-red-500 hover:bg-red-50"
                          >
                            Hapus
                          </Button>
                        </div>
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

        {/* Add / Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-1.5 text-slate-800 font-bold">
                <Wallet className="h-5 w-5 text-blue-500" />
                <span>{selectedExpense ? "Ubah Catatan Pengeluaran" : "Catat Pengeluaran Baru"}</span>
              </DialogTitle>
              <DialogDescription className="font-semibold text-slate-400 text-xs">
                Catat pengeluaran untuk pembukuan laundry secara akurat.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="space-y-4 py-4">
                <div className="space-y-1">
                  <Label htmlFor="category" className="font-bold text-slate-700">Kategori Pengeluaran</Label>
                  <Select
                    value={watchCategory}
                    onValueChange={(val: any) => setValue("category", val)}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OPERATIONAL">OPERATIONAL (Operasional Harian)</SelectItem>
                      <SelectItem value="EQUIPMENT">EQUIPMENT (Beli Alat / Servis Mesin)</SelectItem>
                      <SelectItem value="CHEMICALS">CHEMICALS (Sabun, Pewangi, Plastik)</SelectItem>
                      <SelectItem value="RENT">RENT (Sewa Ruko / Tempat)</SelectItem>
                      <SelectItem value="UTILITIES">UTILITIES (Listrik, Air, Wifi)</SelectItem>
                      <SelectItem value="SALARY">SALARY (Gaji Karyawan)</SelectItem>
                      <SelectItem value="OTHER">OTHER (Lain-lain)</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.category && (
                    <p className="text-xs font-semibold text-red-500">{String(errors.category.message)}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="description" className="font-bold text-slate-700">Deskripsi Lengkap</Label>
                  <Input
                    id="description"
                    type="text"
                    placeholder="Beli Sabun Cuci Rinso 5 Liter"
                    {...register("description")}
                    className="font-medium"
                  />
                  {errors.description && (
                    <p className="text-xs font-semibold text-red-500">{String(errors.description.message)}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="amount" className="font-bold text-slate-700">Nominal (Rp)</Label>
                    <Input id="amount" type="number" placeholder="50000" {...register("amount")} className="font-semibold" />
                    {errors.amount && (
                      <p className="text-xs font-semibold text-red-500">{String(errors.amount.message)}</p>
                    )}
                  </div>
                  {/* Calendar Popover Date Picker */}
                  <div className="space-y-1">
                    <Label htmlFor="expense_date" className="font-bold text-slate-700">Tanggal Pengeluaran</Label>
                    <Popover>
                      <PopoverTrigger
                        render={
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-semibold border-slate-200 bg-white h-10 px-3",
                              !watchExpenseDate && "text-slate-400"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 text-slate-400 shrink-0" />
                            {watchExpenseDate ? (
                              format(new Date(watchExpenseDate), "dd MMMM yyyy", { locale: localeID })
                            ) : (
                              <span>Pilih tanggal...</span>
                            )}
                          </Button>
                        }
                      />
                      <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-md" align="start">
                        <Calendar
                          mode="single"
                          selected={watchExpenseDate ? new Date(watchExpenseDate) : undefined}
                          onSelect={(date) => {
                            if (date) {
                              const yyyy = date.getFullYear();
                              const mm = String(date.getMonth() + 1).padStart(2, "0");
                              const dd = String(date.getDate()).padStart(2, "0");
                              setValue("expense_date", `${yyyy}-${mm}-${dd}`);
                            }
                          }}
                        />
                      </PopoverContent>
                    </Popover>
                    {errors.expense_date && (
                      <p className="text-xs font-semibold text-red-500">{String(errors.expense_date.message)}</p>
                    )}
                  </div>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="font-bold">
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  {saveMutation.isPending ? "Menyimpan..." : "Simpan"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="max-w-sm bg-white">
            <DialogHeader>
              <DialogTitle className="font-bold text-slate-800">Konfirmasi Hapus</DialogTitle>
              <DialogDescription className="font-semibold text-slate-400 text-xs">
                Apakah Anda yakin ingin menghapus catatan pengeluaran ini? Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)} className="w-full font-bold">
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => selectedExpense && deleteMutation.mutate(selectedExpense.id)}
                className="w-full font-bold bg-red-600 hover:bg-red-500 text-white"
              >
                {deleteMutation.isPending ? "Menghapus..." : "Hapus"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AuthGuard>
  );
}
