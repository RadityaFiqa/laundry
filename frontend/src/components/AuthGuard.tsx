"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";

interface AuthGuardProps {
  children: React.ReactNode;
  requiredRole?: "OWNER" | "CASHIER";
}

export default function AuthGuard({ children, requiredRole }: AuthGuardProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        // Redirect to login page if not authenticated
        router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      } else if (
        requiredRole &&
        user?.role !== requiredRole &&
        user?.role !== "OWNER"
      ) {
        // If a specific role is required (like OWNER only) and user is CASHIER, redirect to dashboard
        router.push("/dashboard");
      }
    }
  }, [isLoading, isAuthenticated, user, router, pathname, requiredRole]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-600 border-t-transparent"></div>
          <p className="text-sm font-medium text-slate-500">Memeriksa otentikasi...</p>
        </div>
      </div>
    );
  }

  // Double check role mismatch before rendering content
  if (requiredRole && user?.role !== requiredRole && user?.role !== "OWNER") {
    return null;
  }

  return <>{children}</>;
}
