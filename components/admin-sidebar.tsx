"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, FileText, LogOut, Menu, X, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { clearAuthSession } from "@/lib/api";

export function AdminSidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [mobileOpen, setMobileOpen] = useState(false);

    const handleLogout = () => {
        clearAuthSession();
        setMobileOpen(false);
        router.push("/login");
    };

    const navItems = [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/requests", label: "Requests", icon: FileText },
    ];

    const navContent = (
        <>
            <div className="mb-8 px-4 flex items-center gap-2">
                <Leaf className="h-5 w-5 text-primary" />
                <h2 className="font-display text-xl font-bold tracking-tight">Edger Admin</h2>
            </div>
            <nav className="flex-1 space-y-2">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                                "flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-primary/10 hover:text-primary",
                                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
                            )}
                        >
                            <Icon className="h-5 w-5" />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>
            <div className="mt-auto px-4 space-y-4">
                <div className="flex items-center justify-between px-2">
                    <span className="text-xs text-muted-foreground">Appearance</span>
                    <ThemeToggle />
                </div>
                <Button
                    variant="ghost"
                    className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={handleLogout}
                >
                    <LogOut className="h-5 w-5" />
                    Logout
                </Button>
            </div>
        </>
    );

    return (
        <>
            {/* Mobile top bar */}
            <div className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 backdrop-blur px-4">
                <div className="flex items-center gap-2 font-display font-bold text-lg text-primary">
                    <Leaf className="h-5 w-5" />
                    <span>Edger Admin</span>
                </div>
                <div className="flex items-center gap-1">
                    <ThemeToggle />
                    <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setMobileOpen((prev) => !prev)}
                        aria-label="Toggle admin menu"
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                </div>
            </div>

            {/* Mobile drawer overlay */}
            {mobileOpen && (
                <div className="md:hidden fixed inset-0 z-40 flex">
                    <div
                        className="fixed inset-0 bg-black/50"
                        onClick={() => setMobileOpen(false)}
                    />
                    <div className="relative z-50 flex h-full w-64 flex-col bg-background border-r px-4 py-6 shadow-xl">
                        {navContent}
                    </div>
                </div>
            )}

            {/* Desktop sidebar */}
            <aside className="hidden md:flex h-screen sticky top-0 w-64 flex-col border-r bg-muted/40 px-4 py-8 shrink-0">
                {navContent}
            </aside>
        </>
    );
}
