"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Calendar, Clock, Leaf, Star, User as UserIcon, Mail, CreditCard, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { ReviewDialog } from "@/components/review-dialog";
import { PaymentModal } from "@/components/payment-modal";
import { ChatDialog } from "@/components/chat-dialog";
import { NotificationsMenu } from "@/components/notifications-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { apiFetch, clearAuthSession, getAuthToken, getCurrentUserId, getStoredUser } from "@/lib/api";

interface Request {
    id: number;
    service_type: string;
    address: string;
    scheduled_date: string;
    status: string;
    provider_id?: number;
    after_picture_url?: string | null;
    before_picture_url?: string | null;
    review?: {
        id: number;
        rating: number;
    };
    price?: string;
    payment_status?: "pending" | "paid";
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
    const [requests, setRequests] = useState<Request[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [payingRequestId, setPayingRequestId] = useState<number | null>(null);

    // Active tab and profile states
    const [activeTab, setActiveTab] = useState("requests");
    const [profileUser, setProfileUser] = useState<UserProfile | null>(null);
    const [profileUploading, setProfileUploading] = useState(false);
    const [profileStatus, setProfileStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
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
            setErrorMessage("Could not load your service requests.");
        } finally {
            setIsLoading(false);
        }
    }, []);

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

    const handlePay = async (request: Request) => {
        setErrorMessage(null);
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
                setErrorMessage(err.error || "Failed to initiate payment.");
            }
        } catch (err) {
            console.error("Error initiating payment:", err);
            setErrorMessage("Error initiating payment.");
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
                await fetchRequests();
            } else {
                setErrorMessage("Payment processed, but status confirmation failed.");
            }
        } catch (err) {
            console.error("Error confirming payment:", err);
            setErrorMessage("Error confirming payment status.");
        }
    };

    const handleLogout = () => {
        clearAuthSession();
        router.push("/login");
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
            setProfileStatus(null);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile || !profileUser) return;

        setProfileUploading(true);
        setProfileStatus(null);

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
                setProfileStatus({ type: "success", text: "Profile picture updated successfully." });
            } else {
                setProfileStatus({ type: "error", text: "Failed to upload image." });
            }
        } catch (error) {
            console.error("Error uploading", error);
            setProfileStatus({ type: "error", text: "Error uploading image." });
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

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background">
            <header className="bg-white dark:bg-card border-b sticky top-0 z-10">
                <div className="container flex h-16 items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 font-bold text-xl text-primary">
                        <Leaf className="h-5 w-5" />
                        <span>Edger</span>
                    </Link>
                    <div className="flex items-center gap-2 sm:gap-4">
                        <ThemeToggle />
                        <NotificationsMenu />
                        <Button size="sm" variant="ghost" onClick={() => setActiveTab("profile")}>
                            Profile
                        </Button>
                        <Link href="/request">
                            <Button size="sm">New Request</Button>
                        </Link>
                        <Button size="sm" variant="outline" onClick={handleLogout}>
                            Log out
                        </Button>
                    </div>
                </div>
            </header>

            <main className="container py-8 max-w-4xl mx-auto">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-6">
                        <TabsTrigger value="requests">My Requests</TabsTrigger>
                        <TabsTrigger value="profile">Profile Settings</TabsTrigger>
                    </TabsList>

                    <TabsContent value="requests">
                        <h1 className="text-2xl font-bold mb-6">My Requests</h1>
                        {errorMessage && (
                            <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                                {errorMessage}
                            </div>
                        )}
                        {isLoading ? (
                            <div className="text-center py-10 text-muted-foreground">Loading...</div>
                        ) : (
                            <div className="space-y-4">
                                {requests.length > 0 ? (
                                    requests.map((req) => (
                                        <Card key={req.id}>
                                            <CardHeader className="pb-2">
                                                <div className="flex justify-between items-start gap-4">
                                                    <div>
                                                        <CardTitle className="text-lg capitalize flex items-center gap-2">
                                                            <Leaf className="h-4 w-4 text-green-600" />
                                                            {req.service_type === "mowing"
                                                                ? "Lawn Mowing"
                                                                : req.service_type}
                                                        </CardTitle>
                                                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                                            <MapPin className="h-3 w-3" /> {req.address}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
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
                                                                    Paid
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </CardHeader>
                                            <CardContent>
                                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                                    <div className="flex items-center gap-1">
                                                        <Calendar className="h-4 w-4" /> {req.scheduled_date}
                                                    </div>
                                                    {req.status === "accepted" && (
                                                        <div className="flex items-center gap-1 text-blue-600">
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

                                                <div className="flex flex-wrap items-center justify-end gap-2 mt-4">
                                                    {(req.status === "accepted" ||
                                                        req.status === "completed") && (
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={() => handleChat(req.id)}
                                                            className="gap-2"
                                                        >
                                                            <MessageCircle className="h-4 w-4" /> Message
                                                        </Button>
                                                    )}

                                                    {req.status === "completed" && !req.review && (
                                                        <ReviewDialog
                                                            serviceRequestId={req.id}
                                                            onReviewSubmitted={fetchRequests}
                                                        />
                                                    )}
                                                    {req.status === "completed" && req.review && (
                                                        <span className="inline-flex items-center gap-1 text-sm text-yellow-500 px-2">
                                                            <Star className="h-4 w-4 fill-yellow-500" />{" "}
                                                            {req.review.rating} Stars
                                                        </span>
                                                    )}
                                                    {req.status === "completed" &&
                                                        req.payment_status !== "paid" && (
                                                            <Button
                                                                size="sm"
                                                                onClick={() => handlePay(req)}
                                                                className="gap-2"
                                                            >
                                                                <CreditCard className="h-4 w-4" /> Pay Now
                                                            </Button>
                                                        )}
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))
                                ) : (
                                    <div className="text-center py-16 bg-card rounded-lg border border-dashed">
                                        <h3 className="text-lg font-medium">No requests yet</h3>
                                        <p className="text-muted-foreground mb-4">
                                            Get started by booking your first service.
                                        </p>
                                        <Link href="/request">
                                            <Button>Book Now</Button>
                                        </Link>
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

                                        {profileStatus && (
                                            <p
                                                className={
                                                    profileStatus.type === "success"
                                                        ? "text-sm text-green-600 font-medium"
                                                        : "text-sm text-destructive font-medium"
                                                }
                                            >
                                                {profileStatus.text}
                                            </p>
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
