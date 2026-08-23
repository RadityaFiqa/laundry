"use client";

import { useAuth } from "@/hooks/useAuth";
import AuthGuard from "@/components/AuthGuard";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  LayoutDashboard,
  PlusCircle,
  Receipt,
  Users,
  Settings,
  DollarSign,
  TrendingUp,
  LogOut,
  Menu,
  ChevronLeft,
  ChevronRight,
  UserCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MenuItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  role?: "OWNER" | "CASHIER";
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, isLoggingOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Sync collapsed state from localStorage safely on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("sidebar_collapsed");
      setIsCollapsed(saved === "true");
    }
    setIsMounted(true);
  }, []);

  const toggleSidebar = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem("sidebar_collapsed", String(next));
  };

  const menuItems: MenuItem[] = [
    { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { title: "Transaksi Baru", href: "/orders/new", icon: PlusCircle },
    { title: "Daftar Pesanan", href: "/orders", icon: Receipt },
    { title: "Data Pelanggan", href: "/customers", icon: Users },
    { title: "Layanan & Harga", href: "/services", icon: Settings },
    { title: "Pembayaran", href: "/payments", icon: DollarSign },
    { title: "Pengeluaran", href: "/expenses", icon: DollarSign, role: "OWNER" },
    { title: "Laporan", href: "/reports", icon: TrendingUp, role: "OWNER" },
    { title: "Pengaturan User", href: "/settings", icon: UserCheck, role: "OWNER" },
  ];

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Berhasil logout!");
      router.push("/login");
    } catch {
      toast.error("Gagal logout");
    }
  };

  // Filter menu items by user role
  const filteredMenuItems = menuItems.filter((item) => {
    if (!item.role) return true;
    return user?.role === item.role;
  });

  // Reusable exact and nested route matching logic
  const checkActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }
    if (href === "/orders") {
      return pathname === "/orders" || pathname.startsWith("/orders/");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-slate-150 font-sans">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={cn(
            "hidden border-r border-slate-200 bg-white md:block transition-all duration-300 shrink-0",
            isCollapsed ? "w-16" : "w-64"
          )}
        >
          <div className="flex h-16 items-center border-b border-slate-200 px-4 justify-between">
            <Link
              href="/dashboard"
              className={cn(
                "flex items-center gap-2 font-bold text-slate-800 transition-all",
                isCollapsed && "justify-center w-full"
              )}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                stroke="currentColor"
                className="h-6 w-6 text-blue-600 shrink-0"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M20.893 13.393l-1.135-1.135a2.25 2.25 0 01-1.99-1.84c-.29-1.291-.795-2.528-1.5-3.664a2.25 2.25 0 00-1.922-1.072 24.966 24.966 0 00-6.892 0 2.25 2.25 0 00-1.922 1.072 24.966 24.966 0 00-1.5 3.664 2.25 2.25 0 00-1.99 1.84l-1.135 1.135a2.25 2.25 0 00-.61 2.102 24.707 24.707 0 001.05 3.564 2.25 2.25 0 002.062 1.523h12.12a2.25 2.25 0 002.062-1.523c.278-1.162.63-2.35.105-3.564a2.25 2.25 0 00-.61-2.102z"
                />
              </svg>
              {!isCollapsed && <span className="text-lg tracking-tight font-extrabold text-blue-900">LAUNDRY</span>}
            </Link>
          </div>
          <nav className="space-y-1.5 px-3 py-6">
            {filteredMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = checkActive(item.href);

              const itemContent = (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-200",
                    isActive
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                    isCollapsed && "justify-center px-0 h-10 w-10 mx-auto"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!isCollapsed && <span>{item.title}</span>}
                </Link>
              );

              if (isCollapsed && isMounted) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger render={itemContent} />
                    <TooltipContent side="right" align="center">
                      {item.title}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return itemContent;
            })}
          </nav>
        </aside>

        {/* Content Wrapper */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Header */}
          <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="text-slate-600 hover:text-slate-900 md:hidden"
                aria-label="Open mobile menu"
              >
                <Menu className="h-6 w-6" />
              </button>

              {/* Desktop toggle button */}
              <button
                onClick={toggleSidebar}
                className="hidden md:flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isCollapsed ? <ChevronRight className="h-4.5 w-4.5" /> : <ChevronLeft className="h-4.5 w-4.5" />}
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
                <p className="text-xs font-semibold text-slate-400">
                  {user?.role === "OWNER" ? "Pemilik" : "Kasir"}
                </p>
              </div>

              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50">{children}</main>
        </div>

        {/* Mobile menu sheet using shadcn/ui */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="w-[280px] p-0 bg-white">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu Navigasi</SheetTitle>
              <SheetDescription>Pilih menu untuk berpindah halaman</SheetDescription>
            </SheetHeader>
            <div className="flex h-16 items-center border-b px-6 justify-between bg-slate-50">
              <span className="font-bold text-slate-800">Menu Navigasi</span>
            </div>
            <nav className="space-y-1.5 px-4 py-6">
              {filteredMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = checkActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors duration-205",
                      isActive
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.title}</span>
                  </Link>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </AuthGuard>
  );
}
