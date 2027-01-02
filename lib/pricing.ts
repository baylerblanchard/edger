export type PaymentMethod = "card" | "venmo" | "cash";
export type YardSize = "small" | "medium" | "large" | "xl";

export interface YardTierOption {
    id: YardSize;
    label: string;
    subtitle: string;
    typicalSqft: number;
    multiplier: number;
}

export const YARD_TIERS: YardTierOption[] = [
    {
        id: "small",
        label: "Small",
        subtitle: "~2,500 sq ft",
        typicalSqft: 2500,
        multiplier: 1.0,
    },
    {
        id: "medium",
        label: "Medium",
        subtitle: "~5,000 sq ft",
        typicalSqft: 5000,
        multiplier: 1.35,
    },
    {
        id: "large",
        label: "Large",
        subtitle: "~10,000 sq ft",
        typicalSqft: 10000,
        multiplier: 1.75,
    },
    {
        id: "xl",
        label: "XL",
        subtitle: "15,000+ sq ft",
        typicalSqft: 15000,
        multiplier: 2.25,
    },
];

export function tierFromSqft(sqft: number): YardSize {
    if (sqft < 3500) return "small";
    if (sqft < 7500) return "medium";
    if (sqft < 13000) return "large";
    return "xl";
}

export function estimatePriceFromYard(
    baseServicesTotal: number,
    yardSize: YardSize,
    measuredSqft?: number | null
): number {
    const safeBase = baseServicesTotal > 0 ? baseServicesTotal : 45;

    if (measuredSqft && measuredSqft > 0) {
        const extraThousands = Math.max(0, (measuredSqft - 2500) / 1000);
        const scale = safeBase / 45;
        const raw = safeBase + extraThousands * 6 * scale;
        return Math.max(25, Math.round(raw / 5) * 5);
    }

    const tier = YARD_TIERS.find((t) => t.id === yardSize) ?? YARD_TIERS[1];
    return Math.max(25, Math.round((safeBase * tier.multiplier) / 5) * 5);
}

export function formatYardLabel(yardSize?: string | null, yardSqft?: number | null): string | null {
    if (yardSqft && yardSqft > 0) {
        const formatted = yardSqft.toLocaleString();
        const tierLabel = yardSize ? yardSize.toUpperCase() : "";
        return tierLabel ? `${tierLabel} · ${formatted} sq ft` : `${formatted} sq ft`;
    }
    if (!yardSize) return null;
    const found = YARD_TIERS.find((t) => t.id === yardSize);
    return found ? `${found.label} yard (${found.subtitle})` : `${yardSize} yard`;
}

export function formatPaymentMethodLabel(method?: string | null): string {
    switch (method) {
        case "venmo":
            return "Venmo";
        case "cash":
            return "Cash";
        default:
            return "Card";
    }
}

export function buildVenmoPayUrl(
    venmoHandle: string,
    amount: string | number,
    note: string
): string {
    const clean = venmoHandle.trim().replace(/^@+/, "");
    const numericAmount = Number(amount);
    const formattedAmount = Number.isFinite(numericAmount)
        ? numericAmount.toFixed(2)
        : String(amount);
    return `https://venmo.com/${encodeURIComponent(clean)}?txn=pay&amount=${encodeURIComponent(
        formattedAmount
    )}&note=${encodeURIComponent(note)}`;
}
