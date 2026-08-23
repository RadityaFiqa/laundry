"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState } from "react";
import { Search, Plus, Edit, Trash2, Settings, ShieldAlert } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";

interface ServiceItem {
  id: string;
  name: string;
  unit: "KG" | "PCS";
  price: number;
  estimated_duration_hours: number;
  is_active: boolean;
  created_at: string;
}

const serviceSchema = zod.object({
  name: zod.string().min(1, "Nama layanan wajib diisi").max(100, "Nama maksimal 100 karakter"),
  unit: zod.enum(["KG", "PCS"]),
  price: zod.preprocess(
    (val) => Number(val),
    zod.number().min(100, "Harga minimal Rp 100").positive()
  ),
  estimated_duration_hours: zod.preprocess(
    (val) => Number(val),
    zod.number().min(1, "Durasi minimal 1 jam").int().positive()
  ),
  is_active: zod.boolean().default(true),
});

export default function ServicesPage() {
  const queryClient = useQueryClient();
  const { isOwner } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  // Fetch services
  const { data, isLoading } = useQuery<{ items: ServiceItem[]; total_pages: number }>({
    queryKey: ["services", search, page, isOwner],
    queryFn: async () => {
      const response = await api.get(`/services`, {
        params: { search, page, limit: 10, all: isOwner },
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
    resolver: zodResolver(serviceSchema) as any,
  });

  const watchUnit = watch("unit");
  const watchIsActive = watch("is_active");

  // Open add modal
  const handleAddOpen = () => {
    if (!isOwner) return;
    setSelectedService(null);
    reset({ name: "", unit: "KG", price: 0, estimated_duration_hours: 24, is_active: true });
    setDialogOpen(true);
  };

  // Open edit modal
  const handleEditOpen = (srv: ServiceItem) => {
    if (!isOwner) return;
    setSelectedService(srv);
    reset({
      name: srv.name,
      unit: srv.unit,
      price: srv.price,
      estimated_duration_hours: srv.estimated_duration_hours,
      is_active: srv.is_active,
    });
    setDialogOpen(true);
  };

  // Open delete confirm modal
  const handleDeleteOpen = (srv: ServiceItem) => {
    if (!isOwner) return;
    setSelectedService(srv);
    setDeleteDialogOpen(true);
  };

  // Mutate create or update
  const saveMutation = useMutation({
    mutationFn: async (formData: any) => {
      if (selectedService) {
        // Edit mode
        const response = await api.put(`/services/${selectedService.id}`, formData);
        return response.data.data;
      } else {
        // Create mode
        const response = await api.post(`/services`, formData);
        return response.data.data;
      }
    },
    onSuccess: () => {
      toast.success(selectedService ? "Layanan diperbarui!" : "Layanan ditambahkan!");
      queryClient.invalidateQueries({ queryKey: ["services"] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.message || "Terjadi kesalahan";
      toast.error(errMsg);
    },
  });

  // Mutate delete
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/services/${id}`);
    },
    onSuccess: () => {
      toast.success("Layanan berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: ["services"] });
      setDeleteDialogOpen(false);
    },
    onError: (err: any) => {
      const errMsg =
        err.response?.data?.message ||
        "Gagal menghapus layanan. Layanan ini mungkin telah digunakan pada transaksi lain.";
      toast.error(errMsg);
    },
  });

  const onSubmit = (formData: any) => {
    saveMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Layanan & Harga</h1>
          <p className="text-sm text-slate-500 font-semibold">Kelola daftar layanan cuci dan setrika beserta harganya.</p>
        </div>
        {isOwner && (
          <Button onClick={handleAddOpen} className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm w-full sm:w-auto">
            <Plus className="h-4.5 w-4.5" />
            <span>Tambah Layanan</span>
          </Button>
        )}
      </div>

      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="pb-3 border-b bg-slate-50">
          <div className="flex max-w-sm items-center gap-2">
            <div className="relative w-full">
              <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
              <Input
                type="text"
                placeholder="Cari nama layanan..."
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
              <Settings className="h-12 w-12 mb-2" />
              <p className="text-sm font-bold">Layanan tidak ditemukan.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="font-bold text-slate-655">Nama Layanan</TableHead>
                      <TableHead className="font-bold text-slate-655">Unit</TableHead>
                      <TableHead className="font-bold text-slate-655 text-right">Harga per Unit</TableHead>
                      <TableHead className="font-bold text-slate-655">Estimasi Waktu</TableHead>
                      <TableHead className="font-bold text-slate-655">Status</TableHead>
                      {isOwner && <TableHead className="text-right font-bold text-slate-655">Aksi</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((srv) => (
                      <TableRow key={srv.id} className="hover:bg-slate-50/80">
                        <TableCell className="font-bold text-slate-800">{srv.name}</TableCell>
                        <TableCell className="font-semibold text-slate-600">{srv.unit}</TableCell>
                        <TableCell className="font-bold text-slate-800 text-right">
                          {formatRupiah(srv.price)}
                        </TableCell>
                        <TableCell className="text-slate-600 font-semibold">
                          {srv.estimated_duration_hours} Jam
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                              srv.is_active
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            )}
                          >
                            {srv.is_active ? "Aktif" : "Non-aktif"}
                          </span>
                        </TableCell>
                        {isOwner && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditOpen(srv)}
                                className="h-8 w-8 text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteOpen(srv)}
                                className="h-8 w-8 text-red-600 hover:text-red-500 hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card List View */}
              <div className="space-y-3 md:hidden">
                {data.items.map((srv) => (
                  <div key={srv.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between border-b pb-2">
                      <span className="font-bold text-slate-800 text-sm">{srv.name}</span>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          srv.is_active
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        )}
                      >
                        {srv.is_active ? "Aktif" : "Non-aktif"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Satuan Unit:</span>
                      <span className="font-bold text-slate-600">{srv.unit}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-505 font-medium">
                      <span>Durasi Pengerjaan:</span>
                      <span className="font-semibold text-slate-600">{srv.estimated_duration_hours} Jam</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-base font-black text-slate-800">{formatRupiah(srv.price)}</span>
                      {isOwner && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditOpen(srv)}
                            className="h-8 text-xs font-bold text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                          >
                            Ubah
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteOpen(srv)}
                            className="h-8 text-xs font-bold text-red-650 hover:text-red-500 hover:bg-red-50"
                          >
                            Hapus
                          </Button>
                        </div>
                      )}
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
              <Settings className="h-5 w-5 text-blue-500" />
              <span>{selectedService ? "Ubah Layanan Laundry" : "Tambah Layanan Baru"}</span>
            </DialogTitle>
            <DialogDescription className="font-semibold text-slate-400 text-xs">
              Isi data detail layanan beserta harga dan estimasi durasi selesai.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="name" className="font-bold text-slate-700">Nama Layanan</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Cuci Setrika Standard"
                  {...register("name")}
                  className="font-medium"
                />
                {errors.name && (
                  <p className="text-xs font-semibold text-red-500">{String(errors.name.message)}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="unit" className="font-bold text-slate-700">Unit</Label>
                  <Select
                    value={watchUnit}
                    onValueChange={(val: any) => setValue("unit", val)}
                  >
                    <SelectTrigger id="unit" className="bg-white">
                      <SelectValue placeholder="Pilih unit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="KG">KG (Kiloan)</SelectItem>
                      <SelectItem value="PCS">PCS (Satuan)</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.unit && (
                    <p className="text-xs font-semibold text-red-500">{String(errors.unit.message)}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="estimated_duration_hours" className="font-bold text-slate-700">Estimasi Waktu (Jam)</Label>
                  <Input
                    id="estimated_duration_hours"
                    type="number"
                    placeholder="48"
                    {...register("estimated_duration_hours")}
                    className="font-semibold"
                  />
                  {errors.estimated_duration_hours && (
                    <p className="text-xs font-semibold text-red-500">
                      {String(errors.estimated_duration_hours.message)}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="price" className="font-bold text-slate-700">Harga per Unit (Rp)</Label>
                <Input id="price" type="number" placeholder="7000" {...register("price")} className="font-semibold" />
                {errors.price && (
                  <p className="text-xs font-semibold text-red-500">{String(errors.price.message)}</p>
                )}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Checkbox
                  id="is_active"
                  checked={watchIsActive}
                  onCheckedChange={(checked) => setValue("is_active", !!checked)}
                />
                <Label
                  htmlFor="is_active"
                  className="text-sm font-bold text-slate-700 cursor-pointer"
                >
                  Layanan Aktif (Dapat digunakan dalam transaksi baru)
                </Label>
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
              Apakah Anda yakin ingin menghapus layanan ini? Tindakan ini tidak dapat dibatalkan.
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
              onClick={() => selectedService && deleteMutation.mutate(selectedService.id)}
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
