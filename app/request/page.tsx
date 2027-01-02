"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    ArrowLeft,
    Calendar,
    MapPin,
    Check,
    Leaf,
    Scissors,
    Shovel,
    CreditCard,
    Banknote,
    Smartphone,
    Map,
    Ruler,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, getAuthToken } from "@/lib/api";
import { useToast } from "@/components/toast-provider";
import {
    YARD_TIERS,
    YardSize,
    PaymentMethod,
    estimatePriceFromYard,
} from "@/lib/pricing";
import { YardEstimatorMap, YardMeasurement } from "@/components/yard-estimator-map";

const DRAFT_KEY = "edger_booking_draft";

const SERVICES = [
    {
        id: "mowing",
        title: "Lawn Mowing",
        description: "Standard cut, trim, and cleanup.",
        icon: Leaf,
        priceLabel: "$45 base",
        basePrice: 45,
    },
    {
        id: "edging",
        title: "Detail Edging",
        description: "Crisp lines along driveways and beds.",
        icon: Scissors,
        priceLabel: "+$15 base",
        basePrice: 15,
    },
    {
        id: "weeding",
        title: "Weeding",
        description: "Removal of weeds from flower beds.",
        icon: Shovel,
        priceLabel: "+$25 base",
        basePrice: 25,
    },
];

const PAYMENT_OPTIONS: {
    id: PaymentMethod;
    label: string;
    subtitle: string;
    icon: typeof CreditCard;
}[] = [
    {
        id: "cash",
        label: "Cash",
        subtitle: "Pay in person",
        icon: Banknote,
    },
    {
        id: "venmo",
        label: "Venmo",
        subtitle: "Direct to pro",
        icon: Smartphone,
    },
    {
        id: "card",
        label: "Card",
        subtitle: "Online via Stripe",
        icon: CreditCard,
    },
];

export default function RequestServicePage() {
    const router = useRouter();
    const { toast } = useToast();
    const [selectedServices, setSelectedServices] = useState<string[]>([]);
    const [yardSize, setYardSize] = useState<YardSize>("medium");
    const [measuredSqft, setMeasuredSqft] = useState<number | null>(null);
    const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
    const [showMapEstimator, setShowMapEstimator] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("venmo");
    const [step, setStep] = useState(1);
    const [customPrice, setCustomPrice] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        address: "",
        date: "",
    });
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (typeof window === "undefined") return;

        try {
            const draftRaw = sessionStorage.getItem(DRAFT_KEY);
            if (draftRaw) {
                const draft = JSON.parse(draftRaw);
                if (Array.isArray(draft.selectedServices) && draft.selectedServices.length > 0) {
                    setSelectedServices(draft.selectedServices);
                }
                if (draft.yardSize) setYardSize(draft.yardSize);
                if (draft.measuredSqft) setMeasuredSqft(draft.measuredSqft);
                if (draft.coords) setCoords(draft.coords);
                if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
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

    const baseServiceSum = useMemo(() => {
        return selectedServices.reduce((total, id) => {
            const svc = SERVICES.find((s) => s.id === id);
            return total + (svc?.basePrice || 0);
        }, 0);
    }, [selectedServices]);

    const estimatedPrice = useMemo(() => {
        return estimatePriceFromYard(baseServiceSum, yardSize, measuredSqft);
    }, [baseServiceSum, yardSize, measuredSqft]);

    const effectivePrice = customPrice ?? String(estimatedPrice);
    const todayIso = new Date().toISOString().split("T")[0];

    const toggleService = (id: string) => {
        setSelectedServices((prev) =>
            prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
        );
        setCustomPrice(null);
    };

    const handleSelectTier = (tier: YardSize) => {
        setYardSize(tier);
        setMeasuredSqft(null);
        setCustomPrice(null);
    };

    const handleMapMeasure = useCallback((measurement: YardMeasurement | null) => {
        if (measurement) {
            setMeasuredSqft(measurement.sqft);
            setYardSize(measurement.tier);
            setCoords({ latitude: measurement.latitude, longitude: measurement.longitude });
            setCustomPrice(null);
        } else {
            setMeasuredSqft(null);
        }
    }, []);

    const handleAddressPin = useCallback((pin: { latitude: number; longitude: number }) => {
        setCoords(pin);
    }, []);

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
                    JSON.stringify({
                        selectedServices,
                        yardSize,
                        measuredSqft,
                        coords,
                        paymentMethod,
                        formData,
                        customPrice,
                        step: 2,
                    })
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

            const payload: Record<string, unknown> = {
                service_type: selectedServices.length === 1 ? selectedServices[0] : serviceLabel,
                address: formData.address.trim(),
                scheduled_date: formData.date,
                price: numericPrice,
                payment_method: paymentMethod,
                yard_size: yardSize,
            };

            if (measuredSqft && measuredSqft > 0) {
                payload.yard_sqft = measuredSqft;
            }
            if (coords) {
                payload.latitude = coords.latitude;
                payload.longitude = coords.longitude;
            }

            const res = await apiFetch("/service_requests", {
                method: "POST",
                body: JSON.stringify({ service_request: payload }),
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
            <div className="container max-w-xl mx-auto">
                <div className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
                    <Link href="/" className="hover:text-primary flex items-center gap-1">
                        <ArrowLeft className="h-4 w-4" /> Back to Home
                    </Link>
                </div>

                <Card className="w-full">
                    <CardHeader>
                        <CardTitle className="font-display">Book a Service</CardTitle>
                        <CardDescription>
                            Step {step} of 2:{" "}
                            {step === 1
                                ? "Choose Services & Yard Size"
                                : "Location, Map Estimator & Payment"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {step === 1 && (
                            <div className="space-y-6">
                                <div className="grid gap-3">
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
                                                        <p className="font-medium leading-none">
                                                            {service.title}
                                                        </p>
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
                                </div>

                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="flex items-center gap-1.5">
                                            <Ruler className="h-4 w-4 text-primary" /> Estimated Yard Size
                                        </Label>
                                        <span className="text-xs text-muted-foreground">
                                            Or trace exact lawn on Step 2
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {YARD_TIERS.map((tier) => {
                                            const active = yardSize === tier.id;
                                            return (
                                                <button
                                                    key={tier.id}
                                                    type="button"
                                                    onClick={() => handleSelectTier(tier.id)}
                                                    className={cn(
                                                        "rounded-lg border p-2.5 text-left transition-all",
                                                        active
                                                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                                                            : "bg-card hover:bg-muted/60"
                                                    )}
                                                >
                                                    <div className="font-semibold text-sm">{tier.label}</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {tier.subtitle}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {selectedServices.length > 0 && (
                                    <div className="flex items-center justify-between rounded-lg bg-primary/10 border border-primary/20 px-4 py-3 text-sm">
                                        <div>
                                            <span className="font-medium text-foreground">
                                                Estimated price
                                            </span>
                                            <span className="block text-xs text-muted-foreground capitalize">
                                                {yardSize} yard · {selectedServices.length} service
                                                {selectedServices.length > 1 ? "s" : ""}
                                            </span>
                                        </div>
                                        <span className="font-display text-xl font-bold text-primary">
                                            ${estimatedPrice}
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-5">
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

                                {/* Interactive Satellite Yard Estimator */}
                                <div className="space-y-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full justify-between"
                                        onClick={() => setShowMapEstimator((prev) => !prev)}
                                    >
                                        <span className="flex items-center gap-2">
                                            <Map className="h-4 w-4 text-primary" />
                                            {measuredSqft
                                                ? `Lawn Traced: ${measuredSqft.toLocaleString()} sq ft (${yardSize.toUpperCase()})`
                                                : "Measure My Yard on Satellite Map (Optional)"}
                                        </span>
                                        {showMapEstimator ? (
                                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                                        ) : (
                                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                        )}
                                    </Button>

                                    {showMapEstimator && (
                                        <YardEstimatorMap
                                            address={formData.address}
                                            onMeasure={handleMapMeasure}
                                            onAddressPin={handleAddressPin}
                                        />
                                    )}
                                </div>

                                <div className="grid sm:grid-cols-2 gap-4">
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
                                            <span className="absolute left-3 top-2.5 text-muted-foreground">
                                                $
                                            </span>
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
                                        <p className="text-[11px] text-muted-foreground">
                                            Suggested: ${estimatedPrice}{" "}
                                            {measuredSqft
                                                ? `(from ${measuredSqft.toLocaleString()} sq ft)`
                                                : `(${yardSize} yard)`}
                                        </p>
                                    </div>
                                </div>

                                {/* Payment Method Picker */}
                                <div className="space-y-2.5">
                                    <Label>How would you like to pay after completion?</Label>
                                    <div className="grid grid-cols-3 gap-2.5">
                                        {PAYMENT_OPTIONS.map((option) => {
                                            const Icon = option.icon;
                                            const active = paymentMethod === option.id;
                                            return (
                                                <button
                                                    key={option.id}
                                                    type="button"
                                                    onClick={() => setPaymentMethod(option.id)}
                                                    className={cn(
                                                        "flex flex-col items-center text-center rounded-lg border p-3 transition-all",
                                                        active
                                                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                                                            : "bg-card hover:bg-muted/60"
                                                    )}
                                                >
                                                    <Icon
                                                        className={cn(
                                                            "h-5 w-5 mb-1.5",
                                                            active
                                                                ? "text-primary"
                                                                : "text-muted-foreground"
                                                        )}
                                                    />
                                                    <span className="text-sm font-semibold">
                                                        {option.label}
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {option.subtitle}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {paymentMethod === "cash" &&
                                            "No online fees — pay your provider in cash once the job is done."}
                                        {paymentMethod === "venmo" &&
                                            "No platform fees — send directly to your provider's Venmo once completed."}
                                        {paymentMethod === "card" &&
                                            "Pay online by credit/debit card through Stripe once completed."}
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
