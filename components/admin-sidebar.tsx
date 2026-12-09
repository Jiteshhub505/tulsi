"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { useAdminBasePath } from "@/lib/admin-path";
import { LayoutDashboard, Menu, Receipt, ShoppingBag, Store, Ticket, X, LogOut, Smartphone, type LucideIcon } from "lucide-react";

type NavItem = { title: string; href: string; icon: LucideIcon };

function NavLinks({
  pathname,
  prefix,
  onNavigate,
}: {
  pathname: string;
  prefix: string;
  onNavigate?: () => void;
}) {
  const items: NavItem[] = [
    { title: "Dashboard", href: `${prefix}`, icon: LayoutDashboard },
    { title: "Orders", href: `${prefix}/orders`, icon: Receipt },
    { title: "Inventory", href: `${prefix}/inventory`, icon: Store },
    { title: "Coupons", href: `${prefix}/coupons`, icon: Ticket },
    { title: "Add Product", href: `${prefix}/addproduct`, icon: ShoppingBag },
    { title: "Numbers", href: `${prefix}/numbers`, icon: Smartphone },
  ];

  return (
    <nav className="px-3.5 py-5 space-y-2">
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3.5 rounded-xl px-4 py-3 text-base font-semibold transition cursor-pointer",
              active
                ? "bg-emerald-50 text-emerald-700 shadow-xs"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <Icon className="h-5 w-5 shrink-0" />
            {item.title}
          </Link>
        );
      })}
    </nav>
  );
}

const AdminSidebar = () => {
  const pathname = usePathname();
  const prefix = useAdminBasePath();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="sticky top-0 z-40 flex md:hidden w-full items-center justify-between h-14 px-4 border-b bg-white shrink-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open admin menu"
          className="p-2 -ml-2 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="h-5 w-5 text-slate-800" />
        </button>
        <Logo className="h-6" />
        <div className="w-8" />
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)}>
          <aside className="w-64 h-full bg-white border-r flex flex-col justify-between" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="flex items-center justify-between h-16 px-4 border-b">
                <Logo className="h-7" />
                <button onClick={() => setOpen(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavLinks pathname={pathname} prefix={prefix} onNavigate={() => setOpen(false)} />
            </div>
            <div className="p-4 border-t">
              <button
                onClick={() => {
                  localStorage.removeItem("admin_auth");
                  window.location.reload();
                }}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition text-red-650 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      <aside className="hidden md:flex w-64 h-screen border-r bg-white flex-col justify-between">
        <div>
          <div className="h-16 flex items-center px-4 border-b">
            <Link href="/">
              <Logo className="h-7" />
            </Link>
          </div>
          <NavLinks pathname={pathname} prefix={prefix} />
        </div>
        <div className="p-4 border-t">
          <button
            onClick={() => {
              localStorage.removeItem("admin_auth");
              window.location.reload();
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-base font-semibold transition text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
