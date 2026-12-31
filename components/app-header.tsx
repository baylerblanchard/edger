"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Leaf, Menu, X, Star, LogOut, Plus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationsMenu } from "@/components/notifications-menu";
import { clearAuthSession } from "@/lib/api";

interface AppHeaderProps {
    variant: "homeowner" | "provider";
    onProfileClick?: () => void;
    earnings?: number;
    rating?: number;
}

export function AppHeader({
    variant,
    onProfileClick,
    earnings,
    rating,
}: AppHeaderProps) {
    const router = useRouter();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const handleLogout = () => {
        clearAuthSession();
        setMobileMenuOpen(false);
        router.push("/login");
    };

    return (
        <header className="bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b sticky top-0 z-30">
            <div className="container flex h-16 items-center justify-between gap-2">
                <Link
                    href="/"
                    className="flex items-center gap-2 font-bold text-xl text-primary shrink-0"
                >
                    <Leaf className="h-5 w-5" />
                    <span>Edger</span>
                    {variant === "provider" && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold">
                            Pro
                        </span>
                    )}
                </Link>

                {/* Desktop actions */}
                <div className="hidden md:flex items-center gap-3">
                    <ThemeToggle />
                    <NotificationsMenu />

                    {variant === "provider" && typeof earnings === "number" && (
                        <div className="text-right px-2 border-r border-border">
                            <div className="text-sm font-semibold text-foreground">
                                ${earnings.toFixed(2)}
                            </div>
                            <div className="text-xs text-muted-foreground flex items-center justify-end gap-1">
                                {rating && rating > 0 ? (
                                    <>
                                        <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                                        <span>{rating} rating</span>
                                    </>
                                ) : (
                                    <span>Total earnings</span>
                                )}
                            </div>
                        </div>
                    )}

                    {onProfileClick ? (
                        <Button size="sm" variant="ghost" onClick={onProfileClick} className="gap-1.5">
                            <User className="h-4 w-4" /> Profile
                        </Button>
                    ) : (
                        <Button size="sm" variant="ghost" asChild className="gap-1.5">
                            <Link href="/profile">
                                <User className="h-4 w-4" /> Profile
                            </Link>
                        </Button>
                    )}

                    {variant === "homeowner" && (
                        <Button size="sm" asChild className="gap-1.5">
                            <Link href="/request">
                                <Plus className="h-4 w-4" /> New Request
                            </Link>
                        </Button>
                    )}

                    <Button size="sm" variant="outline" onClick={handleLogout} className="gap-1.5">
                        <LogOut className="h-4 w-4" /> Log out
                    </Button>
                </div>

                {/* Mobile controls */}
                <div className="flex md:hidden items-center gap-1">
                    <ThemeToggle />
                    <NotificationsMenu />
                    <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        aria-label="Toggle navigation menu"
                    >
                        {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                </div>
            </div>

            {/* Mobile dropdown drawer */}
            {mobileMenuOpen && (
                <div className="md:hidden border-t bg-background px-4 py-4 space-y-3 shadow-lg">
                    {variant === "provider" && typeof earnings === "number" && (
                        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
                            <span className="text-muted-foreground">Earnings</span>
                            <div className="flex items-center gap-3">
                                <span className="font-semibold">${earnings.toFixed(2)}</span>
                                {rating && rating > 0 ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-600 dark:text-yellow-400">
                                        <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                                        {rating}
                                    </span>
                                ) : null}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col gap-2">
                        {variant === "homeowner" && (
                            <Button className="w-full justify-start gap-2" asChild>
                                <Link href="/request" onClick={() => setMobileMenuOpen(false)}>
                                    <Plus className="h-4 w-4" /> New Service Request
                                </Link>
                            </Button>
                        )}
                        {onProfileClick ? (
                            <Button
                                variant="secondary"
                                className="w-full justify-start gap-2"
                                onClick={() => {
                                    onProfileClick();
                                    setMobileMenuOpen(false);
                                }}
                            >
                                <User className="h-4 w-4" /> Profile Settings
                            </Button>
                        ) : (
                            <Button variant="secondary" className="w-full justify-start gap-2" asChild>
                                <Link href="/profile" onClick={() => setMobileMenuOpen(false)}>
                                    <User className="h-4 w-4" /> Profile Settings
                                </Link>
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                            onClick={handleLogout}
                        >
                            <LogOut className="h-4 w-4" /> Log out
                        </Button>
                    </div>
                </div>
            )}
        </header>
    );
}
