"use client";

import { useEffect, useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { formatPaymentMethodLabel, formatYardLabel } from "@/lib/pricing";

interface ServiceRequest {
    id: number;
    service_type: string;
    status: string;
    price: string;
    payment_method?: string;
    payment_status?: string;
    yard_size?: string | null;
    yard_sqft?: number | null;
    user: { email: string };
    provider?: { email: string };
    created_at: string;
}

export default function RequestsPage() {
    const [requests, setRequests] = useState<ServiceRequest[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchRequests = async () => {
            try {
                const res = await apiFetch("/admin/service_requests");
                if (res.ok) {
                    const data = await res.json();
                    setRequests(data);
                }
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        fetchRequests();
    }, []);

    if (loading) return <div className="text-muted-foreground">Loading requests...</div>;

    return (
        <div className="space-y-6">
            <h2 className="font-display text-3xl font-bold tracking-tight">Service Requests</h2>

            <div className="rounded-md border overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>ID</TableHead>
                            <TableHead>Service</TableHead>
                            <TableHead>Yard</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Payment</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead>Homeowner</TableHead>
                            <TableHead>Provider</TableHead>
                            <TableHead>Date</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {requests.map((req) => (
                            <TableRow key={req.id}>
                                <TableCell>{req.id}</TableCell>
                                <TableCell className="capitalize">{req.service_type}</TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                    {formatYardLabel(req.yard_size, req.yard_sqft) || "-"}
                                </TableCell>
                                <TableCell>
                                    <Badge
                                        variant={
                                            req.status === "completed"
                                                ? "default"
                                                : req.status === "cancelled"
                                                  ? "destructive"
                                                  : "secondary"
                                        }
                                    >
                                        {req.status}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1.5">
                                        <Badge variant="outline">
                                            {formatPaymentMethodLabel(req.payment_method)}
                                        </Badge>
                                        {req.payment_status === "paid" && (
                                            <Badge className="bg-green-600 hover:bg-green-600">Paid</Badge>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell>${req.price}</TableCell>
                                <TableCell>{req.user.email}</TableCell>
                                <TableCell>{req.provider?.email || "-"}</TableCell>
                                <TableCell>{new Date(req.created_at).toLocaleDateString()}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
