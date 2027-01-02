"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    MapPin,
    Calendar,
    Clock,
    Leaf,
    Star,
    User as UserIcon,
    Mail,
    CreditCard,
    MessageCircle,
    XCircle,
    Banknote,
    Smartphone,
    ExternalLink,
    CheckCircle2,
    Ruler,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ReviewDialog } from "@/components/review-dialog";
import { PaymentModal } from "@/components/payment-modal";
import { ChatDialog } from "@/components/chat-dialog";
import { AppHeader } from "@/components/app-header";
import { useToast } from "@/components/toast-provider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, getAuthToken, getCurrentUserId, getStoredUser } from "@/lib/api";
import {
    buildVenmoPayUrl,
    formatPaymentMethodLabel,
    formatYardLabel,
    PaymentMethod,
} from "@/lib/pricing";

interface Request {
    id: number;
    service_type: string;
    address: string;
    scheduled_date: string;
    status: string;
    provider_id?: number;
    provider?: {
        id: number;
        email: string;
        venmo_handle?: string | null;
    } | null;
    after_picture_url?: string | null;
    before_picture_url?: string | null;
    review?: {
        id: number;
        rating: number;
    };
    price?: string;
    payment_status?: "pending" | "paid";
    payment_method?: PaymentMethod;
    yard_size?: string | null;
    yard_sqft?: number | null;
}

interface UserProfile {
    id: number;
    email: string;
    role: string;
    created_at: string;
    profile_picture_url?: string | null;
}

export default function DashboardPage() {
    const router = useRouter();
    const { toast } = useToast();
    const [requests, setRequests] = useState<Request[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [payingRequestId, setPayingRequestId] = useState<number | null>(null);

    // In-person payment dialog state
    const [inPersonPayReq, setInPersonPayReq] = useState<{
        request: Request;
        method: "cash" | "venmo";
    } | null>(null);
    const [isConfirmingInPerson, setIsConfirmingInPerson] = useState(false);

    // Cancel dialog state
    const [cancellingRequest, setCancellingRequest] = useState<Request | null>(null);
    const [isCancelling, setIsCancelling] = useState(false);

    // Active tab and profile states
    const [activeTab, setActiveTab] = useState("requests");
    const [profileUser, setProfileUser] = useState<UserProfile | null>(null);
    const [profileUploading, setProfileUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    // Chat state
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [chatRequestId, setChatRequestId] = useState<number | null>(null);
    const [currentUserId, setCurrentUserId] = useState<number | null>(null);

    const handleChat = (requestId: number) => {
        setChatRequestId(requestId);
        setIsChatOpen(true);
    };

    const fetchRequests = useCallback(async () => {
        const userId = getCurrentUserId();
        if (!userId) return;

        try {
            const res = await apiFetch(`/service_requests?user_id=${userId}`);
            if (res.ok) {
                const data = await res.json();
                setRequests(data || []);
            }
        } catch (err) {
            console.error("Failed to fetch requests:", err);
            toast.error("Could not load your service requests.");
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        const token = getAuthToken();
        const userId = getCurrentUserId();
        if (!token || !userId) {
            router.push("/login");
            return;
        }

        const user = getStoredUser();
        if (user?.role === "provider") {
            router.push("/provider");
            return;
        }

        setCurrentUserId(userId);
        fetchRequests();

        apiFetch(`/users/${userId}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data) setProfileUser(data);
            })
            .catch((err) => console.error("Failed to fetch profile user:", err));
    }, [router, fetchRequests]);

    const handlePayCard = async (request: Request) => {
        setPayingRequestId(request.id);
        try {
            const res = await apiFetch("/payments", {
                method: "POST",
                body: JSON.stringify({ service_request_id: request.id }),
            });

            if (res.ok) {
                const data = await res.json();
                setClientSecret(data.clientSecret);
                setIsPaymentModalOpen(true);
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Failed to initiate card payment.");
            }
        } catch (err) {
            console.error("Error initiating payment:", err);
            toast.error("Error initiating payment.");
        }
    };

    const handlePaymentSuccess = async (paymentIntentId: string) => {
        if (!payingRequestId) return;

        try {
            const res = await apiFetch("/payments/confirm", {
                method: "POST",
                body: JSON.stringify({
                    service_request_id: payingRequestId,
                    payment_intent_id: paymentIntentId,
                }),
            });

            if (res.ok) {
                setIsPaymentModalOpen(false);
                setClientSecret(null);
                setPayingRequestId(null);
                toast.success("Card payment confirmed! Thank you.");
                await fetchRequests();
            } else {
                toast.error("Payment processed, but status confirmation failed.");
            }
        } catch (err) {
            console.error("Error confirming payment:", err);
            toast.error("Error confirming payment status.");
        }
    };

    const handleConfirmInPersonPayment = async () => {
        if (!inPersonPayReq) return;
        setIsConfirmingInPerson(true);

        try {
            const res = await apiFetch("/payments/confirm_in_person", {
                method: "POST",
                body: JSON.stringify({
                    service_request_id: inPersonPayReq.request.id,
                    payment_method: inPersonPayReq.method,
                }),
            });

            if (res.ok) {
                toast.success(
                    `Marked as paid via ${formatPaymentMethodLabel(inPersonPayReq.method)}! Your provider has been notified.`
                );
                setInPersonPayReq(null);
                await fetchRequests();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Could not confirm payment.");
            }
        } catch {
            toast.error("Unable to reach the server.");
        } finally {
            setIsConfirmingInPerson(false);
        }
    };

    const handleConfirmCancel = async () => {
        if (!cancellingRequest) return;
        setIsCancelling(true);
        try {
            const res = await apiFetch(`/service_requests/${cancellingRequest.id}`, {
                method: "PATCH",
                body: JSON.stringify({ service_request: { status: "cancelled" } }),
            });

            if (res.ok) {
                toast.info("Service request cancelled.");
                setCancellingRequest(null);
                await fetchRequests();
            } else {
                toast.error("Could not cancel this request.");
            }
        } catch {
            toast.error("Unable to reach the server.");
        } finally {
            setIsCancelling(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleUpload = async () => {
        if (!selectedFile || !profileUser) return;

        setProfileUploading(true);
        try {
            const formData = new FormData();
            formData.append("user[profile_picture]", selectedFile);

            const res = await apiFetch(`/users/${profileUser.id}`, {
                method: "PUT",
                body: formData,
            });

            if (res.ok) {
                const updatedUser = await res.json();
                setProfileUser(updatedUser);
                setSelectedFile(null);
                setPreviewUrl(null);
                toast.success("Profile picture updated!");
            } else {
                toast.error("Failed to upload profile picture.");
            }
        } catch (error) {
            console.error("Error uploading", error);
            toast.error("Error uploading image.");
        } finally {
            setProfileUploading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "completed":
                return <Badge className="bg-green-600 hover:bg-green-700">Completed</Badge>;
            case "accepted":
                return <Badge className="bg-blue-600 hover:bg-blue-700">Accepted</Badge>;
            case "cancelled":
                return <Badge variant="destructive">Cancelled</Badge>;
            default:
                return <Badge variant="secondary">Pending</Badge>;
        }
    };

    const getPaymentBadge = (method?: string) => {
        if (method === "venmo") {
            return (
                <Badge variant="outline" className="gap-1 text-sky-600 border-sky-300 dark:text-sky-400 dark:border-sky-800">
                    <Smartphone className="h-3 w-3" /> Venmo
                </Badge>
            );
        }
        if (method === "cash") {
            return (
                <Badge variant="outline" className="gap-1 text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800">
                    <Banknote className="h-3 w-3" /> Cash
                </Badge>
            );
        }
        return (
            <Badge variant="outline" className="gap-1">
                <CreditCard className="h-3 w-3" /> Card
            </Badge>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background">
            <AppHeader variant="homeowner" onProfileClick={() => setActiveTab("profile")} />

            <main className="container py-6 sm:py-8 max-w-4xl mx-auto">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-6">
                        <TabsTrigger value="requests">My Requests</TabsTrigger>
                        <TabsTrigger value="profile">Profile Settings</TabsTrigger>
                    </TabsList>

                    <TabsContent value="requests">
                        <div className="flex items-center justify-between mb-6">
                            <h1 className="font-display text-2xl font-bold">My Requests</h1>
                            <Button size="sm" asChild className="md:hidden">
                                <Link href="/request">New Request</Link>
                            </Button>
                        </div>

                        {isLoading ? (
                            <div className="space-y-4">
                                <Skeleton className="h-40 w-full rounded-xl" />
                                <Skeleton className="h-40 w-full rounded-xl" />
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {requests.length > 0 ? (
                                    requests.map((req) => {
                                        const yardLabel = formatYardLabel(req.yard_size, req.yard_sqft);
                                        const venmoHandle = req.provider?.venmo_handle;
                                        const isUnpaidCompleted =
                                            req.status === "completed" && req.payment_status !== "paid";

                                        return (
                                            <Card key={req.id} className="transition-shadow hover:shadow-md">
                                                <CardHeader className="pb-2">
                                                    <div className="flex justify-between items-start gap-4">
                                                        <div>
                                                            <CardTitle className="text-lg capitalize flex items-center gap-2">
                                                                <Leaf className="h-4 w-4 text-green-600 shrink-0" />
                                                                {req.service_type === "mowing"
                                                                    ? "Lawn Mowing"
                                                                    : req.service_type}
                                                            </CardTitle>
                                                            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                                                <MapPin className="h-3.5 w-3.5 shrink-0" /> {req.address}
                                                            </p>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                            <div className="text-lg font-bold mb-1">
                                                                ${req.price || 45}
                                                            </div>
                                                            <div className="flex flex-col items-end gap-1">
                                                                {getStatusBadge(req.status)}
                                                                {req.payment_status === "paid" && (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="text-green-600 border-green-600"
                                                                    >
                                                                        Paid ({formatPaymentMethodLabel(req.payment_method)})
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </CardHeader>
                                                <CardContent>
                                                    <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                                                        <div className="flex items-center gap-1">
                                                            <Calendar className="h-4 w-4" /> {req.scheduled_date}
                                                        </div>
                                                        {yardLabel && (
                                                            <div className="flex items-center gap-1">
                                                                <Ruler className="h-3.5 w-3.5" /> {yardLabel}
                                                            </div>
                                                        )}
                                                        {getPaymentBadge(req.payment_method)}
                                                        {req.status === "accepted" && (
                                                            <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                                                                <Clock className="h-4 w-4" /> Provider assigned
                                                            </div>
                                                        )}
                                                    </div>

                                                    {req.after_picture_url && (
                                                        <div className="mt-4 space-y-2">
                                                            <span className="text-xs font-semibold text-muted-foreground">
                                                                Service Proof (After)
                                                            </span>
                                                            <div className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 max-w-md shadow-sm">
                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                <img
                                                                    src={req.after_picture_url}
                                                                    alt="Service completion proof"
                                                                    className="w-full h-48 object-cover hover:scale-105 transition-transform duration-300"
                                                                />
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* In-person Venmo/Cash checkout helper on completed unpaid jobs */}
                                                    {isUnpaidCompleted &&
                                                        (req.payment_method === "venmo" ||
                                                            req.payment_method === "cash") && (
                                                            <div className="mt-4 rounded-lg border bg-muted/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                                <div className="text-sm">
                                                                    {req.payment_method === "venmo" ? (
                                                                        <>
                                                                            <p className="font-medium">
                                                                                Pay ${req.price || 45} via Venmo
                                                                            </p>
                                                                            <p className="text-xs text-muted-foreground">
                                                                                {venmoHandle
                                                                                    ? `Send to provider @${venmoHandle} and mark paid below.`
                                                                                    : "Message your provider for their Venmo handle, then mark paid."}
                                                                            </p>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <p className="font-medium">
                                                                                Pay ${req.price || 45} in Cash
                                                                            </p>
                                                                            <p className="text-xs text-muted-foreground">
                                                                                Hand cash directly to your provider and mark paid.
                                                                            </p>
                                                                        </>
                                                                    )}
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    {req.payment_method === "venmo" && venmoHandle && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className="gap-1.5"
                                                                            asChild
                                                                        >
                                                                            <a
                                                                                href={buildVenmoPayUrl(
                                                                                    venmoHandle,
                                                                                    req.price || 45,
                                                                                    `Edger: ${req.service_type} at ${req.address}`
                                                                                )}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                            >
                                                                                Open Venmo{" "}
                                                                                <ExternalLink className="h-3.5 w-3.5" />
                                                                            </a>
                                                                        </Button>
                                                                    )}
                                                                    <Button
                                                                        size="sm"
                                                                        className="gap-1.5"
                                                                        onClick={() =>
                                                                            setInPersonPayReq({
                                                                                request: req,
                                                                                method: req.payment_method as
                                                                                    | "cash"
                                                                                    | "venmo",
                                                                            })
                                                                        }
                                                                    >
                                                                        <CheckCircle2 className="h-4 w-4" />
                                                                        Mark{" "}
                                                                        {formatPaymentMethodLabel(
                                                                            req.payment_method
                                                                        )}{" "}
                                                                        Paid
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )}

                                                    <div className="flex flex-wrap items-center justify-end gap-2 mt-4">
                                                        {(req.status === "pending" ||
                                                            req.status === "accepted") && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="gap-1.5 text-muted-foreground hover:text-destructive"
                                                                onClick={() => setCancellingRequest(req)}
                                                            >
                                                                <XCircle className="h-4 w-4" /> Cancel
                                                            </Button>
                                                        )}

                                                        {(req.status === "accepted" ||
                                                            req.status === "completed") && (
                                                            <Button
                                                                size="sm"
                                                                variant="secondary"
                                                                onClick={() => handleChat(req.id)}
                                                                className="gap-1.5"
                                                            >
                                                                <MessageCircle className="h-4 w-4" /> Message
                                                            </Button>
                                                        )}

                                                        {req.status === "completed" && !req.review && (
                                                            <ReviewDialog
                                                                serviceRequestId={req.id}
                                                                onReviewSubmitted={() => {
                                                                    toast.success("Thanks for your review!");
                                                                    fetchRequests();
                                                                }}
                                                            />
                                                        )}
                                                        {req.status === "completed" && req.review && (
                                                            <span className="inline-flex items-center gap-1 text-sm text-yellow-500 px-2">
                                                                <Star className="h-4 w-4 fill-yellow-500" />{" "}
                                                                {req.review.rating} Stars
                                                            </span>
                                                        )}
                                                        {isUnpaidCompleted &&
                                                            (!req.payment_method ||
                                                                req.payment_method === "card") && (
                                                                <>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="gap-1.5"
                                                                        onClick={() =>
                                                                            setInPersonPayReq({
                                                                                request: req,
                                                                                method: "cash",
                                                                            })
                                                                        }
                                                                    >
                                                                        <Banknote className="h-4 w-4" /> Paid
                                                                        Cash/Venmo
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        onClick={() => handlePayCard(req)}
                                                                        className="gap-1.5"
                                                                    >
                                                                        <CreditCard className="h-4 w-4" /> Pay
                                                                        by Card
                                                                    </Button>
                                                                </>
                                                            )}
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        );
                                    })
                                ) : (
                                    <div className="text-center py-16 bg-card rounded-xl border border-dashed">
                                        <h3 className="text-lg font-medium">No requests yet</h3>
                                        <p className="text-muted-foreground mb-4">
                                            Get started by booking your first service.
                                        </p>
                                        <Button asChild>
                                            <Link href="/request">Book Now</Link>
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="profile" className="max-w-md mx-auto">
                        {profileUser ? (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Profile Settings</CardTitle>
                                    <CardDescription>
                                        Manage your account details and public profile.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    <div className="flex flex-col items-center gap-4">
                                        <Avatar className="h-24 w-24 border-2 border-primary/10">
                                            <AvatarImage
                                                src={previewUrl || profileUser.profile_picture_url || undefined}
                                                alt={profileUser.email}
                                            />
                                            <AvatarFallback className="text-2xl bg-primary/5">
                                                {profileUser.email?.[0]?.toUpperCase() || "U"}
                                            </AvatarFallback>
                                        </Avatar>

                                        <div className="grid w-full max-w-sm items-center gap-1.5">
                                            <Label htmlFor="picture">Profile Picture</Label>
                                            <Input
                                                id="picture"
                                                type="file"
                                                onChange={handleFileChange}
                                                accept="image/*"
                                            />
                                        </div>

                                        {selectedFile && (
                                            <Button onClick={handleUpload} disabled={profileUploading}>
                                                {profileUploading ? "Uploading..." : "Save New Picture"}
                                            </Button>
                                        )}
                                    </div>

                                    <div className="space-y-4 pt-4 border-t">
                                        <div className="grid gap-2">
                                            <Label>Email</Label>
                                            <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50 text-muted-foreground">
                                                <Mail className="h-4 w-4" />
                                                <span>{profileUser.email}</span>
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label>Role</Label>
                                            <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50 text-muted-foreground capitalize">
                                                <UserIcon className="h-4 w-4" />
                                                <span>{profileUser.role}</span>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                                <div className="border-t p-4 flex justify-between items-center text-xs text-muted-foreground">
                                    <span>
                                        Member since {new Date(profileUser.created_at).toLocaleDateString()}
                                    </span>
                                </div>
                            </Card>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground">Loading profile...</div>
                        )}
                    </TabsContent>
                </Tabs>
            </main>

            {/* In-Person Payment Confirmation Dialog */}
            <Dialog
                open={!!inPersonPayReq}
                onOpenChange={(open) => !open && setInPersonPayReq(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Confirm In-Person Payment</DialogTitle>
                        <DialogDescription>
                            Confirm that you paid{" "}
                            <span className="font-semibold text-foreground">
                                ${inPersonPayReq?.request.price || 45}
                            </span>{" "}
                            directly to your provider.
                        </DialogDescription>
                    </DialogHeader>
                    {inPersonPayReq && (
                        <div className="grid grid-cols-2 gap-2 py-2">
                            {(["venmo", "cash"] as const).map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() =>
                                        setInPersonPayReq({ ...inPersonPayReq, method: m })
                                    }
                                    className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-all ${
                                        inPersonPayReq.method === m
                                            ? "border-primary bg-primary/10 text-primary"
                                            : "bg-card hover:bg-muted/60"
                                    }`}
                                >
                                    {m === "venmo" ? (
                                        <Smartphone className="h-4 w-4" />
                                    ) : (
                                        <Banknote className="h-4 w-4" />
                                    )}
                                    {m === "venmo" ? "Venmo" : "Cash"}
                                </button>
                            ))}
                        </div>
                    )}
                    <DialogFooter className="gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setInPersonPayReq(null)}
                            disabled={isConfirmingInPerson}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleConfirmInPersonPayment}
                            disabled={isConfirmingInPerson}
                        >
                            {isConfirmingInPerson
                                ? "Confirming..."
                                : `Confirm ${formatPaymentMethodLabel(inPersonPayReq?.method)} Paid`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Cancel Request Dialog */}
            <Dialog
                open={!!cancellingRequest}
                onOpenChange={(open) => !open && setCancellingRequest(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Cancel Service Request?</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to cancel{" "}
                            <span className="font-medium text-foreground capitalize">
                                {cancellingRequest?.service_type}
                            </span>{" "}
                            at {cancellingRequest?.address}? This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setCancellingRequest(null)}
                            disabled={isCancelling}
                        >
                            Keep Booking
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmCancel}
                            disabled={isCancelling}
                        >
                            {isCancelling ? "Cancelling..." : "Cancel Request"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <PaymentModal
                open={isPaymentModalOpen}
                onOpenChange={setIsPaymentModalOpen}
                clientSecret={clientSecret}
                onSuccess={handlePaymentSuccess}
            />

            <ChatDialog
                open={isChatOpen}
                onOpenChange={setIsChatOpen}
                serviceRequestId={chatRequestId}
                currentUserId={currentUserId}
            />
        </div>
    );
}
