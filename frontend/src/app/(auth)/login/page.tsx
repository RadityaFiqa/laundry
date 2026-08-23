"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { toast } from "sonner";
import { useEffect, Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginSchema = zod.object({
  email: zod.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
  password: zod.string().min(6, "Password minimal 6 karakter"),
});

type LoginForm = zod.infer<typeof loginSchema>;

function LoginFormCard() {
  const { login, isAuthenticated, isLoggingIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push(redirect);
    }
  }, [isAuthenticated, router, redirect]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema) as any,
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data);
      toast.success("Login berhasil!", {
        description: "Selamat datang kembali di Sistem Manajemen Laundry.",
      });
      router.push(redirect);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || "Email atau password salah";
      toast.error("Login gagal", {
        description: errMsg,
      });
    }
  };

  return (
    <Card className="border-slate-800 bg-slate-950/80 text-slate-100 shadow-2xl backdrop-blur-md">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            className="h-8 w-8"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20.893 13.393l-1.135-1.135a2.25 2.25 0 01-1.99-1.84c-.29-1.291-.795-2.528-1.5-3.664a2.25 2.25 0 00-1.922-1.072 24.966 24.966 0 00-6.892 0 2.25 2.25 0 00-1.922 1.072 24.966 24.966 0 00-1.5 3.664 2.25 2.25 0 00-1.99 1.84l-1.135 1.135a2.25 2.25 0 00-.61 2.102 24.707 24.707 0 001.05 3.564 2.25 2.25 0 002.062 1.523h12.12a2.25 2.25 0 002.062-1.523c.278-1.162.63-2.35.105-3.564a2.25 2.25 0 00-.61-2.102z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12.75a3 3 0 116 0 3 3 0 01-6 0z"
            />
          </svg>
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight">
          Laundry Management
        </CardTitle>
        <CardDescription className="text-slate-400">
          Silakan login ke akun Anda
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-slate-300">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="owner@laundry.local"
              className="border-slate-800 bg-slate-900 text-slate-100 placeholder:text-slate-600 focus-visible:ring-blue-500"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs font-medium text-red-500">
                {errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-slate-300">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="border-slate-800 bg-slate-900 text-slate-100 placeholder:text-slate-600 focus-visible:ring-blue-500"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs font-medium text-red-500">
                {errors.password.message}
              </p>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3 pt-2">
          <Button
            type="submit"
            disabled={isLoggingIn}
            className="w-full bg-blue-600 font-semibold text-white hover:bg-blue-500 focus-visible:ring-blue-500 active:bg-blue-700"
          >
            {isLoggingIn ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                Memproses...
              </span>
            ) : (
              "Masuk"
            )}
          </Button>
          <div className="text-center text-xs text-slate-500">
            <p>Owner Seed: owner@laundry.local</p>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-900 px-4 py-12 sm:px-6 lg:px-8">
      {/* Background blobs for premium look */}
      <div className="absolute top-1/4 left-1/4 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-500/20 blur-3xl"></div>
      <div className="absolute bottom-1/4 right-1/4 h-72 w-72 translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl"></div>

      <div className="relative w-full max-w-md">
        <Suspense
          fallback={
            <Card className="border-slate-800 bg-slate-950/80 text-slate-100 shadow-2xl backdrop-blur-md">
              <div className="flex h-64 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-transparent"></div>
              </div>
            </Card>
          }
        >
          <LoginFormCard />
        </Suspense>
      </div>
    </div>
  );
}
