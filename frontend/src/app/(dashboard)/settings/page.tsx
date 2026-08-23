"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatIndoDate } from "@/lib/utils";
import AuthGuard from "@/components/AuthGuard";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState } from "react";
import { Search, Plus, Edit, UserCheck } from "lucide-react";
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
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "CASHIER";
  is_active: boolean;
  created_at: string;
}

const createUserSchema = zod.object({
  name: zod.string().min(1, "Nama wajib diisi").max(100),
  email: zod.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
  password: zod.string().min(6, "Password minimal 6 karakter"),
  role: zod.enum(["OWNER", "CASHIER"]),
});

type CreateUserForm = zod.infer<typeof createUserSchema>;

const updateUserSchema = zod.object({
  name: zod.string().min(1, "Nama wajib diisi").max(100),
  email: zod.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
  password: zod.string().optional(),
  role: zod.enum(["OWNER", "CASHIER"]),
  is_active: zod.boolean(),
});

type UpdateUserForm = zod.infer<typeof updateUserSchema>;

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);

  // Fetch users
  const { data, isLoading } = useQuery<{ items: UserItem[]; total_pages: number }>({
    queryKey: ["users", page],
    queryFn: async () => {
      const response = await api.get(`/users`, {
        params: { page, limit: 10 },
      });
      return response.data.data;
    },
  });

  // Create User Form
  const {
    register: regCreate,
    handleSubmit: handleCreateSubmit,
    setValue: setCreateVal,
    watch: watchCreate,
    reset: resetCreate,
    formState: { errors: createErrors },
  } = useForm<any>({
    resolver: zodResolver(createUserSchema) as any,
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "CASHIER",
    },
  });

  // Update User Form
  const {
    register: regUpdate,
    handleSubmit: handleUpdateSubmit,
    setValue: setUpdateVal,
    watch: watchUpdate,
    reset: resetUpdate,
    formState: { errors: updateErrors },
  } = useForm<any>({
    resolver: zodResolver(updateUserSchema) as any,
  });

  const watchCreateRole = watchCreate("role");
  const watchUpdateRole = watchUpdate("role");
  const watchUpdateActive = watchUpdate("is_active");

  // Open add modal
  const handleAddOpen = () => {
    setSelectedUser(null);
    resetCreate({ name: "", email: "", password: "", role: "CASHIER" });
    setDialogOpen(true);
  };

  // Open edit modal
  const handleEditOpen = (usr: UserItem) => {
    setSelectedUser(usr);
    resetUpdate({
      name: usr.name,
      email: usr.email,
      password: "",
      role: usr.role,
      is_active: usr.is_active,
    });
    setDialogOpen(true);
  };

  // Mutate create
  const createMutation = useMutation({
    mutationFn: async (formData: CreateUserForm) => {
      const response = await api.post(`/users/register`, formData);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("User baru berhasil ditambahkan!");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal membuat user");
    },
  });

  // Mutate update
  const updateMutation = useMutation({
    mutationFn: async (formData: UpdateUserForm) => {
      const payload = { ...formData };
      if (!payload.password) {
        delete payload.password;
      }
      const response = await api.put(`/users/${selectedUser?.id}`, payload);
      return response.data.data;
    },
    onSuccess: () => {
      toast.success("Data user berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal memperbarui user");
    },
  });

  const onSubmit = (formData: any) => {
    if (selectedUser) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const filteredUsers =
    data?.items?.filter(
      (u) =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())
    ) || [];

  return (
    <AuthGuard requiredRole="OWNER">
      <div className="space-y-6 font-sans">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Pengaturan Karyawan</h1>
            <p className="text-sm text-slate-500 font-semibold">Kelola kredensial dan hak akses akun Kasir atau Owner.</p>
          </div>
          <Button onClick={handleAddOpen} className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm w-full sm:w-auto">
            <Plus className="h-4.5 w-4.5" />
            <span>Tambah User</span>
          </Button>
        </div>

        <Card className="shadow-sm border-slate-200 bg-white">
          <CardHeader className="pb-3 border-b bg-slate-50">
            <div className="flex max-w-sm items-center gap-2">
              <div className="relative w-full">
                <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Cari nama atau email..."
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
            ) : filteredUsers.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center text-slate-400">
                <UserCheck className="h-12 w-12 mb-2" />
                <p className="text-sm font-bold">Akun user tidak ditemukan.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="font-bold text-slate-655">Nama Pengguna</TableHead>
                        <TableHead className="font-bold text-slate-655">Email</TableHead>
                        <TableHead className="font-bold text-slate-655">Peran Akses</TableHead>
                        <TableHead className="font-bold text-slate-655">Status Akun</TableHead>
                        <TableHead className="font-bold text-slate-655">Tanggal Dibuat</TableHead>
                        <TableHead className="text-right font-bold text-slate-655">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((usr) => (
                        <TableRow key={usr.id} className="hover:bg-slate-50/80">
                          <TableCell className="font-bold text-slate-800">{usr.name}</TableCell>
                          <TableCell className="font-semibold text-slate-600">{usr.email}</TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                                usr.role === "OWNER"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-blue-100 text-blue-800"
                              )}
                            >
                              {usr.role === "OWNER" ? "Pemilik" : "Kasir"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                                usr.is_active
                                  ? "bg-green-100 text-green-800"
                                  : "bg-red-100 text-red-800"
                              )}
                            >
                              {usr.is_active ? "Aktif" : "Non-aktif"}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 font-semibold">
                            {formatIndoDate(usr.created_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditOpen(usr)}
                              className="h-8 w-8 text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Card List View */}
                <div className="space-y-3 md:hidden">
                  {filteredUsers.map((usr) => (
                    <div key={usr.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="font-bold text-slate-800 text-sm">{usr.name}</span>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                            usr.is_active
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          )}
                        >
                          {usr.is_active ? "Aktif" : "Non-aktif"}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-550 font-medium">
                        <span>Email:</span>
                        <span className="font-bold text-slate-700">{usr.email}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-550 font-medium">
                        <span>Peran:</span>
                        <span className="font-semibold text-slate-600">{usr.role === "OWNER" ? "Pemilik" : "Kasir"}</span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t mt-1">
                        <span className="text-[10px] text-slate-400 font-semibold">{formatIndoDate(usr.created_at)}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditOpen(usr)}
                          className="h-8 text-xs font-bold text-blue-600 hover:text-blue-500 hover:bg-blue-50"
                        >
                          Ubah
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

        {/* Create / Edit User Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md bg-white">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-1.5 text-slate-800 font-bold">
                <UserCheck className="h-5 w-5 text-blue-500" />
                <span>{selectedUser ? "Ubah Data Akun User" : "Tambah Akun User Baru"}</span>
              </DialogTitle>
              <DialogDescription className="font-semibold text-slate-400 text-xs">
                Buat atau ubah kredensial akses masuk akun karyawan laundry.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={
                selectedUser
                  ? handleUpdateSubmit((data) => onSubmit(data))
                  : handleCreateSubmit((data) => onSubmit(data))
              }
            >
              <div className="space-y-4 py-4">
                <div className="space-y-1">
                  <Label htmlFor="usr_name" className="font-bold text-slate-700">Nama Karyawan</Label>
                  <Input
                    id="usr_name"
                    type="text"
                    placeholder="Budi Setiawan"
                    {...(selectedUser ? regUpdate("name") : regCreate("name"))}
                    className="font-medium"
                  />
                  {selectedUser
                    ? updateErrors.name && (
                        <p className="text-xs font-semibold text-red-500">{String(updateErrors.name.message)}</p>
                      )
                    : createErrors.name && (
                        <p className="text-xs font-semibold text-red-500">{String(createErrors.name.message)}</p>
                      )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="usr_email" className="font-bold text-slate-700">Alamat Email</Label>
                  <Input
                    id="usr_email"
                    type="email"
                    placeholder="budi@example.com"
                    {...(selectedUser ? regUpdate("email") : regCreate("email"))}
                    className="font-semibold"
                  />
                  {selectedUser
                    ? updateErrors.email && (
                        <p className="text-xs font-semibold text-red-500">{String(updateErrors.email.message)}</p>
                      )
                    : createErrors.email && (
                        <p className="text-xs font-semibold text-red-500">{String(createErrors.email.message)}</p>
                      )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="usr_pass" className="font-bold text-slate-700">
                    Password {selectedUser ? "(Kosongkan jika tidak diubah)" : ""}
                  </Label>
                  <Input
                    id="usr_pass"
                    type="password"
                    placeholder="******"
                    {...(selectedUser ? regUpdate("password") : regCreate("password"))}
                    className="font-semibold"
                  />
                  {selectedUser
                    ? updateErrors.password && (
                        <p className="text-xs font-semibold text-red-500">{String(updateErrors.password.message)}</p>
                      )
                    : createErrors.password && (
                        <p className="text-xs font-semibold text-red-500">{String(createErrors.password.message)}</p>
                      )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="usr_role" className="font-bold text-slate-700">Peran Akses</Label>
                    <Select
                      value={selectedUser ? watchUpdateRole : watchCreateRole}
                      onValueChange={(val: any) =>
                        selectedUser ? setUpdateVal("role", val) : setCreateVal("role", val)
                      }
                    >
                      <SelectTrigger id="usr_role" className="bg-white">
                        <SelectValue placeholder="Pilih Peran" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CASHIER">CASHIER (Kasir Toko)</SelectItem>
                        <SelectItem value="OWNER">OWNER (Pemilik Laundry)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedUser && (
                    <div className="flex flex-col justify-end gap-2 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="usr_active"
                          checked={watchUpdateActive}
                          onCheckedChange={(checked) => setUpdateVal("is_active", !!checked)}
                        />
                        <Label htmlFor="usr_active" className="text-sm font-bold text-slate-700 cursor-pointer">
                          Akun Aktif
                        </Label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="font-bold">
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={selectedUser ? updateMutation.isPending : createMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  {selectedUser
                    ? updateMutation.isPending
                      ? "Menyimpan..."
                      : "Simpan"
                    : createMutation.isPending
                    ? "Menyimpan..."
                    : "Simpan"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AuthGuard>
  );
}
