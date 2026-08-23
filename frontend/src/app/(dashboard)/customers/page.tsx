"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatIndoDate } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState } from "react";
import { Search, Plus, Edit, Trash2, UserPlus, Users } from "lucide-react";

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

interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  created_at: string;
}

const customerSchema = zod.object({
  name: zod.string().min(1, "Nama wajib diisi").max(100, "Nama maksimal 100 karakter"),
  phone: zod.string().min(8, "No telepon minimal 8 digit").max(20, "No telepon maksimal 20 digit"),
  address: zod.string().min(1, "Alamat wajib diisi"),
  notes: zod.string().optional(),
});

type CustomerForm = zod.infer<typeof customerSchema>;

export default function CustomersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Fetch customers
  const { data, isLoading } = useQuery<{ items: Customer[]; total_pages: number }>({
    queryKey: ["customers", search, page],
    queryFn: async () => {
      const response = await api.get(`/customers`, {
        params: { search, page, limit: 10 },
      });
      return response.data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(customerSchema) as any,
  });

  // Open add modal
  const handleAddOpen = () => {
    setSelectedCustomer(null);
    reset({ name: "", phone: "", address: "", notes: "" });
    setDialogOpen(true);
  };

  // Open edit modal
  const handleEditOpen = (customer: Customer) => {
    setSelectedCustomer(customer);
    reset({
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      notes: customer.notes || "",
    });
    setDialogOpen(true);
  };

  // Open delete confirm modal
  const handleDeleteOpen = (customer: Customer) => {
    setSelectedCustomer(customer);
    setDeleteDialogOpen(true);
  };

  // Mutate create or update
  const saveMutation = useMutation({
    mutationFn: async (formData: CustomerForm) => {
      if (selectedCustomer) {
        // Edit mode
        const response = await api.put(`/customers/${selectedCustomer.id}`, formData);
        return response.data.data;
      } else {
        // Create mode
        const response = await api.post(`/customers`, formData);
        return response.data.data;
      }
    },
    onSuccess: () => {
      toast.success(selectedCustomer ? "Data pelanggan diperbarui!" : "Pelanggan baru ditambahkan!");
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal menyimpan data pelanggan");
    },
  });

  // Mutate delete
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customers/${id}`);
    },
    onSuccess: () => {
      toast.success("Pelanggan berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      setDeleteDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal menghapus pelanggan");
    },
  });

  const onSubmit = (formData: any) => {
    saveMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Data Pelanggan</h1>
          <p className="text-sm text-slate-500 font-semibold">Kelola kontak, alamat, dan data pelanggan laundry.</p>
        </div>
        <Button onClick={handleAddOpen} className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm w-full sm:w-auto">
          <UserPlus className="h-4.5 w-4.5" />
          <span>Tambah Pelanggan</span>
        </Button>
      </div>

      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="pb-3 border-b bg-slate-50">
          <div className="flex max-w-sm items-center gap-2">
            <div className="relative w-full">
              <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
              <Input
                type="text"
                placeholder="Cari nama atau telepon..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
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
          ) : !data?.items || data.items.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-slate-400">
              <Users className="h-12 w-12 mb-2" />
              <p className="text-sm font-bold">Data pelanggan tidak ditemukan.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="font-bold text-slate-655">Nama</TableHead>
                      <TableHead className="font-bold text-slate-655">No. Telepon</TableHead>
                      <TableHead className="font-bold text-slate-655">Alamat</TableHead>
                      <TableHead className="font-bold text-slate-655">Catatan</TableHead>
                      <TableHead className="font-bold text-slate-655">Tanggal Registrasi</TableHead>
                      <TableHead className="text-right font-bold text-slate-655">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((cust) => (
                      <TableRow key={cust.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-bold text-slate-800">{cust.name}</TableCell>
                        <TableCell className="font-semibold text-slate-600">{cust.phone}</TableCell>
                        <TableCell className="text-slate-500 max-w-xs truncate font-medium">{cust.address}</TableCell>
                        <TableCell className="text-slate-400 text-xs italic font-medium">
                          {cust.notes || "-"}
                        </TableCell>
                        <TableCell className="text-slate-500 text-xs font-semibold">
                          {formatIndoDate(cust.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditOpen(cust)}
                              className="h-8 w-8 text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteOpen(cust)}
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
                {data.items.map((cust) => (
                  <div key={cust.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between border-b pb-2">
                      <span className="font-bold text-slate-800 text-sm">{cust.name}</span>
                      <span className="text-xs text-slate-400 font-semibold">{formatIndoDate(cust.created_at)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>No. Telepon:</span>
                      <span className="font-bold text-slate-700">{cust.phone}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Alamat:</span>
                      <span className="font-semibold text-slate-600 text-right max-w-[200px] truncate">{cust.address}</span>
                    </div>
                    {cust.notes && (
                      <div className="text-xs text-slate-400 italic bg-slate-50 p-2 rounded">
                        &ldquo;{cust.notes}&rdquo;
                      </div>
                    )}
                    <div className="flex justify-end gap-2 pt-2 border-t mt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditOpen(cust)}
                        className="h-8 text-xs font-bold text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                      >
                        Ubah
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteOpen(cust)}
                        className="h-8 text-xs font-bold text-red-650 hover:text-red-500 hover:bg-red-50"
                      >
                        Hapus
                      </Button>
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
              <Users className="h-5 w-5 text-blue-500" />
              <span>{selectedCustomer ? "Ubah Data Pelanggan" : "Tambah Pelanggan Baru"}</span>
            </DialogTitle>
            <DialogDescription className="font-semibold text-slate-400 text-xs">
              Isi data detail identitas pelanggan untuk transaksi laundry.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="name" className="font-bold text-slate-700">Nama Lengkap</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Siti Aminah"
                  {...register("name")}
                  className="font-medium"
                />
                {errors.name && (
                  <p className="text-xs font-semibold text-red-500">{String(errors.name.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="phone" className="font-bold text-slate-700">Nomor Telepon / WA</Label>
                <Input
                  id="phone"
                  type="text"
                  placeholder="0856xxxxxxxx"
                  {...register("phone")}
                  className="font-medium"
                />
                {errors.phone && (
                  <p className="text-xs font-semibold text-red-500">{String(errors.phone.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="address" className="font-bold text-slate-700">Alamat Lengkap</Label>
                <Input
                  id="address"
                  type="text"
                  placeholder="Jl. Sudirman No. 22"
                  {...register("address")}
                  className="font-medium"
                />
                {errors.address && (
                  <p className="text-xs font-semibold text-red-500">{String(errors.address.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="notes" className="font-bold text-slate-700">Catatan Khusus (Opsional)</Label>
                <Input
                  id="notes"
                  type="text"
                  placeholder="Pelanggan prioritas, minta pewangi ekstra"
                  {...register("notes")}
                  className="font-medium"
                />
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
              Apakah Anda yakin ingin menghapus pelanggan ini? Tindakan ini tidak dapat dibatalkan.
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
              onClick={() => selectedCustomer && deleteMutation.mutate(selectedCustomer.id)}
              className="w-full font-bold bg-red-600 hover:bg-red-500 text-white"
            >
              {deleteMutation.isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
