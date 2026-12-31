"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminSidebar } from "@/components/admin-sidebar";
import { getAuthToken, getStoredUser } from "@/lib/api";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const token = getAuthToken();
        const user = getStoredUser();

        if (!token || user?.role !== "admin") {
            router.push("/login");
        } else {
            setIsLoading(false);
        }
    }, [router]);

    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="text-muted-foreground">Loading admin panel...</div>
            </div>
        );
    }

    return (
        <div className="flex flex-col md:flex-row min-h-screen">
            <AdminSidebar />
            <main className="flex-1 overflow-y-auto bg-background p-4 sm:p-8">
                {children}
            </main>
        </div>
    );
}
