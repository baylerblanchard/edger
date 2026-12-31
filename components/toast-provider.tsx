"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
    id: string;
    message: string;
    variant: ToastVariant;
}

interface ToastContextValue {
    toast: {
        success: (message: string) => void;
        error: (message: string) => void;
        info: (message: string) => void;
    };
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: string) => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const push = useCallback(
        (message: string, variant: ToastVariant) => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
            setTimeout(() => dismiss(id), 4000);
        },
        [dismiss]
    );

    const value = useMemo<ToastContextValue>(
        () => ({
            toast: {
                success: (msg: string) => push(msg, "success"),
                error: (msg: string) => push(msg, "error"),
                info: (msg: string) => push(msg, "info"),
            },
        }),
        [push]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
            >
                <AnimatePresence>
                    {toasts.map((item) => (
                        <motion.div
                            key={item.id}
                            initial={{ opacity: 0, y: 16, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.96 }}
                            transition={{ duration: 0.2 }}
                            className={cn(
                                "pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg backdrop-blur-md",
                                item.variant === "success" &&
                                    "bg-emerald-50/95 border-emerald-200 text-emerald-950 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-50",
                                item.variant === "error" &&
                                    "bg-red-50/95 border-red-200 text-red-950 dark:bg-red-950/90 dark:border-red-800 dark:text-red-50",
                                item.variant === "info" &&
                                    "bg-card/95 border-border text-card-foreground"
                            )}
                        >
                            {item.variant === "success" && (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            )}
                            {item.variant === "error" && (
                                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                            )}
                            {item.variant === "info" && (
                                <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                            )}
                            <p className="text-sm font-medium flex-1 leading-snug">{item.message}</p>
                            <button
                                type="button"
                                onClick={() => dismiss(item.id)}
                                className="opacity-60 hover:opacity-100 transition-opacity"
                                aria-label="Dismiss notification"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return ctx;
}
