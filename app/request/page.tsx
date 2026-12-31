"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Calendar, MapPin, Check, Leaf, Scissors, Shovel } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, getAuthToken } from "@/lib/api";
import { useToast } from "@/components/toast-provider";

const DRAFT_KEY = "edger_booking_draft";

const SERVICES = [
    {
        id: "mowing",
        title: "Lawn Mowing",
        description: "Standard cut, trim, and cleanup.",
        icon: Leaf,
        priceLabel: "$45",
        basePrice: 45,
    },
    {
        id: "edging",
        title: "Detail Edging",
        description: "Crisp lines along driveways and beds.",
        icon: Scissors,
        priceLabel: "+$15",
        basePrice: 15,
    },
    {
        id: "weeding",
        title: "Weeding",
        description: "Removal of weeds from flower beds.",
        icon: Shovel,
        priceLabel: "+$25",
        basePrice: 25,
    },
];

export default function RequestServicePage() {
    const router = useRouter();
    const { toast } = useToast();
    const [selectedServices, setSelectedServices] = useState<string[]>([]);
    const [step, setStep] = useState(1);
    const [customPrice, setCustomPrice] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        address: "",
        date: "",
    });
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Pre-select service from ?service= query or restore saved draft
    useEffect(() => {
        if (typeof window === "undefined") return;

        try {
            const draftRaw = sessionStorage.getItem(DRAFT_KEY);
            if (draftRaw) {
                const draft = JSON.parse(draftRaw);
                if (Array.isArray(draft.selectedServices) && draft.selectedServices.length > 0) {
                    setSelectedServices(draft.selectedServices);
                }
                if (draft.formData) setFormData(draft.formData);
                if (draft.customPrice) setCustomPrice(draft.customPrice);
                if (draft.step) setStep(draft.step);
                sessionStorage.removeItem(DRAFT_KEY);
                return;
            }
        } catch {
            // ignore malformed draft
        }

        const params = new URLSearchParams(window.location.search);
        const preselected = params.get("service");
        if (preselected && SERVICES.some((s) => s.id === preselected)) {
            setSelectedServices([preselected]);
        }
    }, []);

    const estimatedPrice = useMemo(() => {
        const sum = selectedServices.reduce((total, id) => {
            const svc = SERVICES.find((s) => s.id === id);
            return total + (svc?.basePrice || 0);
        }, 0);
        return sum || 45;
    }, [selectedServices]);

    const effectivePrice = customPrice ?? String(estimatedPrice);
    const todayIso = new Date().toISOString().split("T")[0];

    const toggleService = (id: string) => {
        setSelectedServices((prev) =>
            prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
        );
        setCustomPrice(null);
    };

    const handleNext = () => {
        setError(null);
        setStep(2);
    };

    const handleBack = () => {
        setError(null);
        setStep(1);
    };

    const handleConfirmBooking = async () => {
        setError(null);
        const token = getAuthToken();
        if (!token) {
            try {
                sessionStorage.setItem(
                    DRAFT_KEY,
                    JSON.stringify({ selectedServices, formData, customPrice, step: 2 })
                );
            } catch {
                // ignore storage quota errors
            }
            toast.info("Please sign in to complete your booking — your details are saved.");
            router.push("/login");
            return;
        }

        if (!formData.address.trim() || !formData.date) {
            setError("Please enter your property address and preferred date.");
            return;
        }

        const numericPrice = Number(effectivePrice);
        if (!numericPrice || numericPrice <= 0) {
            setError("Please enter a valid offer price greater than $0.");
            return;
        }

        setIsSubmitting(true);
        try {
            const serviceLabel = selectedServices
                .map((id) => SERVICES.find((s) => s.id === id)?.title || id)
                .join(", ");

            const res = await apiFetch("/service_requests", {
                method: "POST",
                body: JSON.stringify({
                    service_request: {
                        service_type: selectedServices.length === 1 ? selectedServices[0] : serviceLabel,
                        address: formData.address.trim(),
                        scheduled_date: formData.date,
                        price: numericPrice,
                    },
                }),
            });

            if (res.ok) {
                toast.success("Service booked! Waiting for a local pro to accept.");
                router.push("/dashboard");
            } else {
                const data = await res.json().catch(() => ({}));
                setError(
                    typeof data === "object" && data !== null
                        ? Object.values(data).flat().join(", ") || "Could not create booking."
                        : "Could not create booking."
                );
            }
        } catch {
            setError("Unable to reach the server. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background py-8 px-4">
            <div className="container max-w-lg mx-auto">
                <div className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
                    <Link href="/" className="hover:text-primary flex items-center gap-1">
                        <ArrowLeft className="h-4 w-4" /> Back to Home
                    </Link>
                </div>

                <Card className="w-full">
                    <CardHeader>
                        <CardTitle className="font-display">Book a Service</CardTitle>
                        <CardDescription>
                            Step {step} of 2: {step === 1 ? "Choose Services" : "Property & Schedule Details"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {step === 1 && (
                            <div className="grid gap-4">
                                {SERVICES.map((service) => {
                                    const Icon = service.icon;
                                    const isSelected = selectedServices.includes(service.id);
                                    return (
                                        <div
                                            key={service.id}
                                            onClick={() => toggleService(service.id)}
                                            className={cn(
                                                "flex items-start space-x-4 rounded-lg border p-4 cursor-pointer transition-colors hover:bg-muted/60",
                                                isSelected
                                                    ? "border-primary bg-green-50 dark:bg-green-900/20"
                                                    : "bg-card"
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    "p-2 rounded-full",
                                                    isSelected
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-muted"
                                                )}
                                            >
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <p className="font-medium leading-none">{service.title}</p>
                                                    <span className="text-sm font-semibold">
                                                        {service.priceLabel}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-muted-foreground">
                                                    {service.description}
                                                </p>
                                            </div>
                                            {isSelected && <Check className="h-5 w-5 text-primary" />}
                                        </div>
                                    );
                                })}
                                {selectedServices.length > 0 && (
                                    <div className="flex items-center justify-between rounded-md bg-muted/50 px-4 py-2 text-sm">
                                        <span className="text-muted-foreground">Estimated total</span>
                                        <span className="font-bold text-primary">${estimatedPrice}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="address">Property Address</Label>
                                    <div className="relative">
                                        <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id="address"
                                            placeholder="e.g. 123 Maple Ave, Austin, TX"
                                            className="pl-9"
                                            required
                                            value={formData.address}
                                            onChange={(e) =>
                                                setFormData({ ...formData, address: e.target.value })
                                            }
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="date">Preferred Date</Label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id="date"
                                            type="date"
                                            min={todayIso}
                                            className="pl-9"
                                            required
                                            value={formData.date}
                                            onChange={(e) =>
                                                setFormData({ ...formData, date: e.target.value })
                                            }
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="price">Offer Price ($)</Label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                                        <Input
                                            id="price"
                                            type="number"
                                            min={1}
                                            className="pl-8"
                                            placeholder={String(estimatedPrice)}
                                            value={effectivePrice}
                                            onChange={(e) => setCustomPrice(e.target.value)}
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Estimated total for your selected services: ${estimatedPrice}. You can adjust this offer.
                                    </p>
                                </div>
                                {error && <p className="text-sm text-destructive font-medium">{error}</p>}
                            </div>
                        )}
                    </CardContent>
                    <CardFooter className="flex justify-between">
                        {step > 1 ? (
                            <Button variant="outline" onClick={handleBack} disabled={isSubmitting}>
                                Back
                            </Button>
                        ) : (
                            <div />
                        )}

                        {step < 2 ? (
                            <Button onClick={handleNext} disabled={selectedServices.length === 0}>
                                Next Step
                            </Button>
                        ) : (
                            <Button onClick={handleConfirmBooking} disabled={isSubmitting}>
                                {isSubmitting ? "Booking..." : "Confirm Booking"}
                            </Button>
                        )}
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}
