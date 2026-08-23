"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { formatRupiah } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { Trash2, Plus, Users, UserPlus, ShoppingBag, ChevronsUpDown, Check, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface ServiceItem {
  id: string;
  name: string;
  unit: "KG" | "PCS";
  price: number;
  estimated_duration_hours: number;
}

const orderSchema = zod.object({
  customer_id: zod.string().min(1, "Pelanggan harus dipilih"),
  discount: zod.preprocess(
    (val) => Number(val || 0),
    zod.number().min(0, "Diskon tidak boleh negatif")
  ),
  notes: zod.string().optional(),
  estimated_finished_at: zod.string().min(1, "Estimasi tanggal selesai harus ditentukan"),
  items: zod
    .array(
      zod.object({
        service_id: zod.string().min(1, "Layanan harus dipilih"),
        quantity: zod.preprocess(
          (val) => Number(val),
          zod.number().min(0.01, "Kuantitas minimal 0.01").positive()
        ),
      })
    )
    .min(1, "Minimal harus ada 1 layanan"),
});

type OrderForm = zod.infer<typeof orderSchema>;

const customerSchema = zod.object({
  name: zod.string().min(1, "Nama wajib diisi").max(100),
  phone: zod.string().min(8, "No telepon minimal 8 digit").max(20),
  address: zod.string().min(1, "Alamat wajib diisi"),
});

type CustomerForm = zod.infer<typeof customerSchema>;

export default function NewOrderPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [serviceOpenMap, setServiceOpenMap] = useState<Record<number, boolean>>({});

  // Fetch active customers
  const { data: customers } = useQuery<Customer[]>({
    queryKey: ["customers-active", customerSearch],
    queryFn: async () => {
      const response = await api.get(`/customers`, {
        params: { search: customerSearch, limit: 50 },
      });
      return response.data.data.items;
    },
  });

  // Fetch active laundry services
  const { data: services } = useQuery<ServiceItem[]>({
    queryKey: ["services-active"],
    queryFn: async () => {
      const response = await api.get(`/services`, {
        params: { limit: 100, all: false }, // Cashiers can only select active services
      });
      return response.data.data.items;
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(orderSchema) as any,
    defaultValues: {
      customer_id: "",
      discount: 0,
      notes: "",
      estimated_finished_at: "",
      items: [{ service_id: "", quantity: 1 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchItems = watch("items");
  const watchDiscount = watch("discount") || 0;
  const watchCustomerID = watch("customer_id");
  const watchFinishedAt = watch("estimated_finished_at");

  const [subtotal, setSubtotal] = useState(0);
  const [total, setTotal] = useState(0);

  // Calculate live pricing
  useEffect(() => {
    if (!services || !watchItems) return;

    let sub = 0;
    watchItems.forEach((item: any) => {
      if (!item.service_id) return;
      const srv = services.find((s) => s.id === item.service_id);
      if (srv) {
        sub += item.quantity * srv.price;
      }
    });

    setSubtotal(sub);
    setTotal(Math.max(0, sub - watchDiscount));
  }, [watchItems, watchDiscount, services]);

  // Handle estimation suggestion based on selected services
  useEffect(() => {
    if (!services || !watchItems) return;

    let maxHours = 0;
    watchItems.forEach((item: any) => {
      if (!item.service_id) return;
      const srv = services.find((s) => s.id === item.service_id);
      if (srv && srv.estimated_duration_hours > maxHours) {
        maxHours = srv.estimated_duration_hours;
      }
    });

    if (maxHours > 0) {
      const date = new Date();
      date.setHours(date.getHours() + maxHours);
      // Format as YYYY-MM-DD
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const dd = String(date.getDate()).padStart(2, "0");
      setValue("estimated_finished_at", `${yyyy}-${mm}-${dd}`);
    }
  }, [watchItems, services, setValue]);

  // Customer inline form
  const {
    register: regCust,
    handleSubmit: handleCustSubmit,
    reset: resetCust,
    formState: { errors: custErrors },
  } = useForm<CustomerForm>({
    resolver: zodResolver(customerSchema) as any,
  });

  const saveCustomerMutation = useMutation({
    mutationFn: async (formData: CustomerForm) => {
      const response = await api.post(`/customers`, formData);
      return response.data.data;
    },
    onSuccess: (data) => {
      toast.success("Pelanggan baru berhasil ditambahkan!");
      queryClient.invalidateQueries({ queryKey: ["customers-active"] });
      setValue("customer_id", data.id || ""); // auto-select newly created customer
      setCustomerDialogOpen(false);
      resetCust();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal membuat pelanggan");
    },
  });

  // Submit Order Mutation
  const saveOrderMutation = useMutation({
    mutationFn: async (formData: any) => {
      // Format estimated finished date as RFC3339 string (end of day to be safe)
      const finishedDate = new Date(formData.estimated_finished_at);
      finishedDate.setHours(18, 0, 0, 0); // Default to 6 PM

      const payload = {
        ...formData,
        estimated_finished_at: finishedDate.toISOString(),
      };

      const response = await api.post(`/orders`, payload);
      return response.data.data;
    },
    onSuccess: (data) => {
      toast.success("Transaksi pesanan berhasil disimpan!");
      router.push(`/orders/${data.id}`);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Gagal menyimpan pesanan");
    },
  });

  const onSubmit = (formData: any) => {
    if (formData.discount > subtotal) {
      toast.error("Diskon tidak boleh melebihi subtotal!");
      return;
    }
    saveOrderMutation.mutate(formData);
  };

  const getOpenService = (index: number) => {
    return serviceOpenMap[index] || false;
  };

  const setOpenService = (index: number, open: boolean) => {
    setServiceOpenMap((prev) => ({ ...prev, [index]: open }));
  };

  return (
    <div className="space-y-6 font-sans">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Transaksi Baru</h1>
        <p className="text-sm text-slate-500 font-semibold">Buat pesanan laundry baru pelanggan.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-3">
        {/* Left Form Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Selection Card */}
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-1.5 text-slate-800">
                <Users className="h-5 w-5 text-blue-500" />
                <span>Pilih Pelanggan</span>
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCustomerDialogOpen(true)}
                className="flex items-center gap-1 text-xs border-blue-200 text-blue-600 hover:bg-blue-50 font-bold"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Pelanggan Baru</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="customer_id" className="font-bold text-slate-700">Pelanggan</Label>
                <div className="relative">
                  <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                    <PopoverTrigger
                      render={
                        <Button
                          id="customer_id"
                          type="button"
                          variant="outline"
                          role="combobox"
                          aria-expanded={customerOpen}
                          className="w-full justify-between bg-white text-left font-semibold text-slate-800 border-slate-200 h-10 px-3"
                        >
                          {watchCustomerID ? (
                            (() => {
                              const c = customers?.find((cust) => cust.id === watchCustomerID);
                              return c ? `${c.name} — ${c.phone}` : "Mencari pelanggan...";
                            })()
                          ) : (
                            <span className="text-slate-400 font-medium">Pilih atau cari pelanggan...</span>
                          )}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      }
                    />
                    <PopoverContent className="w-[320px] sm:w-[420px] p-0 bg-white shadow-lg border border-slate-200" align="start">
                      <Command>
                        <CommandInput
                          placeholder="Ketik nama atau nomor telepon..."
                          value={customerSearch}
                          onValueChange={setCustomerSearch}
                        />
                        <CommandList>
                          <CommandEmpty>Pelanggan tidak ditemukan.</CommandEmpty>
                          <CommandGroup>
                            {customers?.map((c) => (
                              <CommandItem
                                key={c.id}
                                value={`${c.name} ${c.phone}`}
                                onSelect={() => {
                                  setValue("customer_id", c.id);
                                  setCustomerOpen(false);
                                }}
                                className="cursor-pointer py-2 px-3 border-b last:border-0 hover:bg-slate-50"
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4 shrink-0",
                                    watchCustomerID === c.id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <div className="flex-1">
                                  <div className="font-bold text-slate-850 text-sm">{c.name}</div>
                                  <div className="text-[10px] text-slate-450 font-semibold">{c.phone}</div>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                {errors.customer_id && (
                  <p className="text-xs font-semibold text-red-500 mt-1">
                    {String(errors.customer_id.message)}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Service Additions Card */}
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-1.5 text-slate-800">
                <ShoppingBag className="h-5 w-5 text-blue-500" />
                <span>Daftar Layanan</span>
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ service_id: "", quantity: 1 })}
                className="flex items-center gap-1 text-xs border-emerald-250 text-emerald-600 hover:bg-emerald-50 font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Item</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              {fields.map((field, index) => {
                const selectedSrvId = watch(`items.${index}.service_id`);
                const srv = services?.find((s) => s.id === selectedSrvId);
                const itemPrice = srv ? srv.price : 0;
                const itemUnit = srv ? srv.unit : "-";
                const itemQty = watch(`items.${index}.quantity`) || 0;
                const itemSub = itemQty * itemPrice;

                return (
                  <div
                    key={field.id}
                    className="grid gap-4 border-b border-slate-100 pb-4 last:border-0 last:pb-0 sm:grid-cols-12 sm:items-end bg-slate-50/50 p-4 rounded-lg border border-slate-100"
                  >
                    {/* Service Selection */}
                    <div className="space-y-1.5 sm:col-span-6">
                      <Label className="font-bold text-slate-700">Layanan #{index + 1}</Label>
                      <Popover
                        open={getOpenService(index)}
                        onOpenChange={(open) => setOpenService(index, open)}
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              aria-expanded={getOpenService(index)}
                              className="w-full justify-between bg-white text-left font-semibold text-slate-800 border-slate-200 h-10 px-3 truncate"
                            >
                              {selectedSrvId ? (
                                (() => {
                                  const s = services?.find((srvItem) => srvItem.id === selectedSrvId);
                                  return s ? `${s.name} — ${formatRupiah(s.price)} / ${s.unit}` : "Pilih layanan...";
                                })()
                              ) : (
                                <span className="text-slate-400 font-medium">Pilih layanan...</span>
                              )}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          }
                        />
                        <PopoverContent className="w-[320px] p-0 bg-white shadow-lg border border-slate-200" align="start">
                          <Command>
                            <CommandInput placeholder="Cari layanan..." />
                            <CommandList>
                              <CommandEmpty>Layanan tidak ditemukan.</CommandEmpty>
                              <CommandGroup>
                                {services?.map((s) => (
                                  <CommandItem
                                    key={s.id}
                                    value={s.name}
                                    onSelect={() => {
                                      setValue(`items.${index}.service_id`, s.id);
                                      setOpenService(index, false);
                                    }}
                                    className="cursor-pointer py-2 px-3 border-b last:border-0 hover:bg-slate-50"
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4 shrink-0",
                                        selectedSrvId === s.id ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                    <div className="flex-1">
                                      <div className="font-bold text-slate-850 text-sm">{s.name}</div>
                                      <div className="text-[10px] text-slate-550 font-semibold mt-0.5">
                                        {formatRupiah(s.price)} / {s.unit}
                                      </div>
                                    </div>
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Quantity */}
                    <div className="space-y-1.5 sm:col-span-3">
                      <Label htmlFor={`items.${index}.quantity`} className="font-bold text-slate-700">
                        Kuantitas {srv ? `(${itemUnit})` : ""}
                      </Label>
                      <Input
                        id={`items.${index}.quantity`}
                        type="number"
                        step="0.01"
                        placeholder="1.0"
                        {...register(`items.${index}.quantity`)}
                        className="bg-white font-semibold"
                      />
                    </div>

                    {/* Item Subtotal Info */}
                    <div className="flex flex-col justify-end h-10 sm:col-span-2">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Subtotal</span>
                      <span className="font-bold text-slate-800 text-sm">
                        {formatRupiah(itemSub)}
                      </span>
                    </div>

                    {/* Delete Item */}
                    <div className="flex justify-end sm:col-span-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={fields.length <= 1}
                        onClick={() => remove(index)}
                        className="h-10 w-full sm:w-10 text-red-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 border border-transparent sm:border-slate-200 rounded-lg"
                      >
                        <Trash2 className="h-4.5 w-4.5" />
                        <span className="sm:hidden ml-2 font-bold text-xs">Hapus Item</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
              {errors.items && (
                <p className="text-xs font-semibold text-red-500 mt-1">{String(errors.items.message)}</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Checkout Column */}
        <div className="space-y-6">
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="bg-slate-50 border-b">
              <CardTitle className="text-base font-bold text-slate-800">Ringkasan Pembayaran</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              {/* Estimasi Tanggal Selesai (Date Picker Calendar) */}
              <div className="space-y-1.5">
                <Label htmlFor="estimated_finished_at" className="font-bold text-slate-700">Estimasi Tanggal Selesai</Label>
                <div className="relative">
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-semibold border-slate-200 bg-white h-10 px-3",
                            !watchFinishedAt && "text-slate-400"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4 text-slate-400 shrink-0" />
                          {watchFinishedAt ? (
                            format(new Date(watchFinishedAt), "dd MMMM yyyy", { locale: localeID })
                          ) : (
                            <span>Pilih tanggal selesai...</span>
                          )}
                        </Button>
                      }
                    />
                    <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-md" align="start">
                      <Calendar
                        mode="single"
                        selected={watchFinishedAt ? new Date(watchFinishedAt) : undefined}
                        onSelect={(date) => {
                          if (date) {
                            const yyyy = date.getFullYear();
                            const mm = String(date.getMonth() + 1).padStart(2, "0");
                            const dd = String(date.getDate()).padStart(2, "0");
                            setValue("estimated_finished_at", `${yyyy}-${mm}-${dd}`);
                          } else {
                            setValue("estimated_finished_at", "");
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                {errors.estimated_finished_at && (
                  <p className="text-xs font-semibold text-red-500 mt-1">
                    {String(errors.estimated_finished_at.message)}
                  </p>
                )}
              </div>

              {/* Input Diskon */}
              <div className="space-y-1.5">
                <Label htmlFor="discount" className="font-bold text-slate-700">Diskon (Rp)</Label>
                <Input
                  id="discount"
                  type="number"
                  placeholder="0"
                  {...register("discount")}
                  className="bg-white font-semibold"
                />
                {errors.discount && (
                  <p className="text-xs font-semibold text-red-500 mt-1">{String(errors.discount.message)}</p>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="notes" className="font-bold text-slate-700">Catatan Tambahan</Label>
                <Input
                  id="notes"
                  type="text"
                  placeholder="Titik noda pada kemeja..."
                  {...register("notes")}
                  className="bg-white font-semibold"
                />
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <div className="flex justify-between text-sm text-slate-500 font-semibold">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                {watchDiscount > 0 && (
                  <div className="flex justify-between text-sm text-red-500 font-bold">
                    <span>Diskon:</span>
                    <span>- {formatRupiah(watchDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-black text-slate-800">
                  <span>Total Tagihan:</span>
                  <span>{formatRupiah(total)}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="bg-slate-50 border-t flex flex-col gap-2 pt-4">
              <Button
                type="submit"
                disabled={saveOrderMutation.isPending}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 text-sm shadow-sm"
              >
                {saveOrderMutation.isPending ? "Menyimpan Transaksi..." : "Simpan Pesanan"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/orders")}
                className="w-full h-11 font-semibold text-sm"
              >
                Batal
              </Button>
            </CardFooter>
          </Card>
        </div>
      </form>

      {/* Inline Add Customer Dialog */}
      <Dialog open={customerDialogOpen} onOpenChange={setCustomerDialogOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1.5 text-slate-850 font-bold">
              <UserPlus className="h-5 w-5 text-blue-500" />
              <span>Tambah Pelanggan Baru</span>
            </DialogTitle>
            <DialogDescription className="font-medium text-slate-400 text-xs">
              Buat data pelanggan baru secara cepat tanpa meninggalkan halaman transaksi.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCustSubmit((data) => saveCustomerMutation.mutate(data))}>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label htmlFor="cust_name" className="font-semibold text-slate-700">Nama Lengkap</Label>
                <Input
                  id="cust_name"
                  type="text"
                  placeholder="Siti Aminah"
                  {...regCust("name")}
                  className="font-medium"
                />
                {custErrors.name && (
                  <p className="text-xs font-semibold text-red-500">{String(custErrors.name.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cust_phone" className="font-semibold text-slate-700">Nomor Telepon / WA</Label>
                <Input
                  id="cust_phone"
                  type="text"
                  placeholder="0856xxxxxxxx"
                  {...regCust("phone")}
                  className="font-medium"
                />
                {custErrors.phone && (
                  <p className="text-xs font-semibold text-red-500">{String(custErrors.phone.message)}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cust_address" className="font-semibold text-slate-700">Alamat</Label>
                <Input
                  id="cust_address"
                  type="text"
                  placeholder="Jl. Sudirman No. 22"
                  {...regCust("address")}
                  className="font-medium"
                />
                {custErrors.address && (
                  <p className="text-xs font-semibold text-red-500">{String(custErrors.address.message)}</p>
                )}
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCustomerDialogOpen(false)}
                className="w-full sm:w-auto font-bold"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={saveCustomerMutation.isPending}
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                {saveCustomerMutation.isPending ? "Menyimpan..." : "Simpan Pelanggan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
