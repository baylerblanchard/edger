"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import {
    MapPin,
    Calendar,
    CheckCircle2,
    Briefcase,
    Star,
    MessageCircle,
    User as UserIcon,
    Mail,
    Banknote,
    Smartphone,
    CreditCard,
    Ruler,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ChatDialog } from "@/components/chat-dialog";
import { AppHeader } from "@/components/app-header";
import { useToast } from "@/components/toast-provider";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { CompleteJobDialog } from "@/components/complete-job-dialog";
import { JobsMap } from "@/components/jobs-map";
import { useRouter } from "next/navigation";
import { apiFetch, getAuthToken, getCurrentUserId, getStoredUser } from "@/lib/api";
import { formatPaymentMethodLabel, formatYardLabel, PaymentMethod } from "@/lib/pricing";

interface Job {
    id: number;
    service_type: string;
    address: string;
    scheduled_date: string;
    status: string;
    provider_id?: number;
    price?: string;
    payment_status?: "pending" | "paid";
    payment_method?: PaymentMethod;
    yard_size?: string | null;
    yard_sqft?: number | null;
    latitude?: number | string | null;
    longitude?: number | string | null;
}

interface ReviewItem {
    id: number;
    rating: number;
    comment?: string;
    created_at: string;
    reviewer?: {
        email: string;
    };
}

interface UserProfile {
    id: number;
    email: string;
    role: string;
    created_at: string;
    venmo_handle?: string | null;
    profile_picture_url?: string | null;
}

export default function ProviderDashboard() {
    const router = useRouter();
    const { toast } = useToast();
    const [availableJobs, setAvailableJobs] = useState<Job[]>([]);
    const [myJobs, setMyJobs] = useState<Job[]>([]);
    const [userId, setUserId] = useState<number | null>(null);
    const [rating, setRating] = useState<number>(0);
    const [earnings, setEarnings] = useState<number>(0);
    const [reviews, setReviews] = useState<ReviewItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyJobId, setBusyJobId] = useState<number | null>(null);

    // Profile and controlled tab states
    const [activeTab, setActiveTab] = useState("available");
    const [profileUser, setProfileUser] = useState<UserProfile | null>(null);
    const [venmoInput, setVenmoInput] = useState("");
    const [savingVenmo, setSavingVenmo] = useState(false);
    const [profileUploading, setProfileUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    // Chat state
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [chatRequestId, setChatRequestId] = useState<number | null>(null);

    // Job Completion modal states
    const [completingJobId, setCompletingJobId] = useState<number | null>(null);
    const [isCompleteDialogOpen, setIsCompleteDialogOpen] = useState(false);

    const handleChat = (requestId: number) => {
        setChatRequestId(requestId);
        setIsChatOpen(true);
    };

    const fetchJobs = useCallback(async () => {
        const token = getAuthToken();
        const currentId = getCurrentUserId();
        if (!token || !currentId) {
            router.push("/login");
            return;
        }

        const user = getStoredUser();
        if (user?.role === "homeowner") {
            router.push("/dashboard");
            return;
        }

        setUserId(currentId);

        try {
            const [profileRes, availableRes, myJobsRes] = await Promise.all([
                apiFetch(`/users/${currentId}`),
                apiFetch("/service_requests?status=pending"),
                apiFetch(`/service_requests?provider_id=${currentId}`),
            ]);

            if (profileRes.ok) {
                const data = await profileRes.json();
                setProfileUser(data);
                setVenmoInput(data.venmo_handle || "");
                setRating(data.average_rating || 0);
                setEarnings(data.total_earnings || 0);
                setReviews(data.provided_reviews || []);
            }

            if (availableRes.ok) {
                setAvailableJobs(await availableRes.json());
            }

            if (myJobsRes.ok) {
                setMyJobs(await myJobsRes.json());
            }
        } catch (error) {
            console.error("Failed to fetch jobs", error);
            toast.error("Failed to refresh jobs.");
        } finally {
            setLoading(false);
        }
    }, [router, toast]);

    useEffect(() => {
        fetchJobs();
    }, [fetchJobs]);

    const acceptJob = async (jobId: number) => {
        setBusyJobId(jobId);
        try {
            const res = await apiFetch(`/service_requests/${jobId}`, {
                method: "PATCH",
                body: JSON.stringify({
                    service_request: { status: "accepted" },
                }),
            });

            if (res.ok) {
                toast.success("Job accepted! Added to My Schedule.");
                await fetchJobs();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Failed to accept job.");
            }
        } catch (err) {
            console.error("Error accepting job:", err);
            toast.error("Error accepting job.");
        } finally {
            setBusyJobId(null);
        }
    };

    const completeJob = async (jobId: number, afterPhotoFile?: File | null) => {
        try {
            const formData = new FormData();
            formData.append("service_request[status]", "completed");
            if (afterPhotoFile) {
                formData.append("service_request[after_picture]", afterPhotoFile);
            }

            const res = await apiFetch(`/service_requests/${jobId}`, {
                method: "PATCH",
                body: formData,
            });

            if (res.ok) {
                toast.success("Job marked complete! Homeowner notified.");
                await fetchJobs();
            } else {
                toast.error("Could not complete job.");
            }
        } catch (err) {
            console.error("Error completing job:", err);
            toast.error("Error completing job.");
        }
    };

    const confirmInPersonReceived = async (job: Job) => {
        setBusyJobId(job.id);
        const method = job.payment_method === "venmo" ? "venmo" : "cash";
        try {
            const res = await apiFetch("/payments/confirm_in_person", {
                method: "POST",
                body: JSON.stringify({
                    service_request_id: job.id,
                    payment_method: method,
                }),
            });

            if (res.ok) {
                toast.success(
                    `${formatPaymentMethodLabel(method)} payment marked received!`
                );
                await fetchJobs();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Could not confirm payment.");
            }
        } catch {
            toast.error("Error confirming payment.");
        } finally {
            setBusyJobId(null);
        }
    };

    const handleCompleteClick = (jobId: number) => {
        setCompletingJobId(jobId);
        setIsCompleteDialogOpen(true);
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
                toast.error("Failed to upload image.");
            }
        } catch (error) {
            console.error("Error uploading", error);
            toast.error("Error uploading image.");
        } finally {
            setProfileUploading(false);
        }
    };

    const handleSaveVenmo = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!profileUser) return;

        setSavingVenmo(true);
        try {
            const res = await apiFetch(`/users/${profileUser.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    user: { venmo_handle: venmoInput.trim() },
                }),
            });

            if (res.ok) {
                const updatedUser = await res.json();
                setProfileUser(updatedUser);
                setVenmoInput(updatedUser.venmo_handle || "");
                toast.success("Venmo handle saved!");
            } else {
                toast.error("Could not save Venmo handle.");
            }
        } catch {
            toast.error("Error saving Venmo handle.");
        } finally {
            setSavingVenmo(false);
        }
    };

    interface JobCardProps {
        job: Job;
        isMyJob: boolean;
        isBusy: boolean;
        onAccept: (id: number) => void;
        onComplete: (id: number) => void;
        onConfirmPaid: (job: Job) => void;
        onChat: (id: number) => void;
    }

    const JobCard = ({
        job,
        isMyJob,
        isBusy,
        onAccept,
        onComplete,
        onConfirmPaid,
        onChat,
    }: JobCardProps) => {
        const yardLabel = formatYardLabel(job.yard_size, job.yard_sqft);
        const isInPerson = job.payment_method === "cash" || job.payment_method === "venmo";

        return (
            <motion.div whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                <Card className="overflow-hidden hover:shadow-lg transition-shadow">
                    <CardHeader className="pb-2">
                        <div className="flex justify-between items-start gap-2">
                            <div className="space-y-1">
                                <CardTitle className="text-lg capitalize">
                                    {job.service_type === "mowing" ? "Lawn Mowing" : job.service_type}
                                </CardTitle>
                                <p className="text-sm text-muted-foreground flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 shrink-0" /> {job.address}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <span className="text-lg font-bold text-green-600 dark:text-green-400">
                                    ${job.price || "45.00"}
                                </span>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="pb-2 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                                <Calendar className="h-4 w-4" /> {job.scheduled_date}
                            </span>
                            {yardLabel && (
                                <span className="flex items-center gap-1 text-xs">
                                    <Ruler className="h-3.5 w-3.5" /> {yardLabel}
                                </span>
                            )}
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            <Badge
                                variant={
                                    job.status === "accepted"
                                        ? "default"
                                        : job.status === "completed"
                                          ? "secondary"
                                          : "outline"
                                }
                                className={cn(
                                    "font-normal capitalize",
                                    job.status === "completed" &&
                                        "bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900/40 dark:text-green-300"
                                )}
                            >
                                {job.status}
                            </Badge>
                            <Badge variant="outline" className="gap-1 font-normal">
                                {job.payment_method === "venmo" ? (
                                    <Smartphone className="h-3 w-3 text-sky-500" />
                                ) : job.payment_method === "cash" ? (
                                    <Banknote className="h-3 w-3 text-emerald-600" />
                                ) : (
                                    <CreditCard className="h-3 w-3" />
                                )}
                                {formatPaymentMethodLabel(job.payment_method)}
                            </Badge>
                            {job.payment_status === "paid" && (
                                <Badge
                                    variant="outline"
                                    className="text-green-600 border-green-600 font-normal"
                                >
                                    Paid
                                </Badge>
                            )}
                        </div>
                    </CardContent>
                    <CardFooter className="pt-2 bg-slate-50 dark:bg-slate-900/50">
                        {isMyJob ? (
                            job.status === "completed" ? (
                                job.payment_status !== "paid" && isInPerson ? (
                                    <div className="flex gap-2 w-full">
                                        <Button
                                            className="flex-1 min-h-10 gap-1.5"
                                            disabled={isBusy}
                                            onClick={() => onConfirmPaid(job)}
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                            {isBusy
                                                ? "Saving..."
                                                : `Confirm ${formatPaymentMethodLabel(job.payment_method)} Received`}
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="icon"
                                            className="min-h-10 min-w-10"
                                            onClick={() => onChat(job.id)}
                                            aria-label="Message homeowner"
                                        >
                                            <MessageCircle className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ) : (
                                    <Button className="w-full" variant="outline" disabled>
                                        <CheckCircle2 className="mr-2 h-4 w-4" />{" "}
                                        {job.payment_status === "paid"
                                            ? "Completed & Paid"
                                            : "Completed (Awaiting Payment)"}
                                    </Button>
                                )
                            ) : (
                                <div className="flex gap-2 w-full">
                                    <Button
                                        className="flex-1 min-h-10"
                                        variant="default"
                                        onClick={() => onComplete(job.id)}
                                    >
                                        Mark Complete
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="icon"
                                        className="min-h-10 min-w-10"
                                        onClick={() => onChat(job.id)}
                                        aria-label="Message homeowner"
                                    >
                                        <MessageCircle className="h-4 w-4" />
                                    </Button>
                                </div>
                            )
                        ) : (
                            <Button
                                className="w-full min-h-10"
                                disabled={isBusy}
                                onClick={() => onAccept(job.id)}
                            >
                                {isBusy ? "Accepting..." : "Accept Job"}
                            </Button>
                        )}
                    </CardFooter>
                </Card>
            </motion.div>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background">
            <AppHeader
                variant="provider"
                onProfileClick={() => setActiveTab("profile")}
                earnings={earnings}
                rating={rating}
            />

            <main className="container py-6 sm:py-8 max-w-4xl mx-auto">
                <h1 className="font-display text-2xl font-bold mb-6">Provider Dashboard</h1>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-4 mb-6">
                        <TabsTrigger value="available" className="flex items-center gap-1.5">
                            <Briefcase className="h-4 w-4" />{" "}
                            <span className="hidden sm:inline">Available Jobs</span>
                            <span className="sm:hidden">Jobs</span>
                        </TabsTrigger>
                        <TabsTrigger value="schedule" className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4" />{" "}
                            <span className="hidden sm:inline">My Schedule</span>
                            <span className="sm:hidden">Schedule</span>
                        </TabsTrigger>
                        <TabsTrigger value="reviews" className="flex items-center gap-1.5">
                            <Star className="h-4 w-4" /> Reviews
                        </TabsTrigger>
                        <TabsTrigger value="profile" className="flex items-center gap-1.5">
                            <UserIcon className="h-4 w-4" /> Profile
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="available" className="space-y-4">
                        {!loading && availableJobs.length > 0 && (
                            <div className="mb-2 space-y-2">
                                <h3 className="text-sm font-semibold text-muted-foreground">
                                    Nearby Job Locations Map
                                </h3>
                                <JobsMap
                                    pins={availableJobs
                                        .map((job) => ({
                                            id: job.id,
                                            title: job.service_type,
                                            address: job.address,
                                            latitude: Number(job.latitude),
                                            longitude: Number(job.longitude),
                                            price: job.price || "45.00",
                                        }))
                                        .filter((p) => p.latitude && p.longitude)}
                                />
                            </div>
                        )}
                        {loading ? (
                            <div className="grid md:grid-cols-2 gap-4">
                                <Skeleton className="h-48 w-full rounded-xl" />
                                <Skeleton className="h-48 w-full rounded-xl" />
                            </div>
                        ) : availableJobs.length > 0 ? (
                            <div className="grid md:grid-cols-2 gap-4">
                                <AnimatePresence>
                                    {availableJobs.map((job, index) => (
                                        <motion.div
                                            key={job.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            transition={{ duration: 0.25, delay: index * 0.04 }}
                                        >
                                            <JobCard
                                                job={job}
                                                isMyJob={false}
                                                isBusy={busyJobId === job.id}
                                                onAccept={acceptJob}
                                                onComplete={handleCompleteClick}
                                                onConfirmPaid={confirmInPersonReceived}
                                                onChat={handleChat}
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-xl bg-card">
                                <p>No new jobs available in your area.</p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="schedule" className="space-y-4">
                        {!loading && myJobs.length > 0 && (
                            <div className="mb-2 space-y-2">
                                <h3 className="text-sm font-semibold text-muted-foreground">
                                    My Scheduled Job Locations Map
                                </h3>
                                <JobsMap
                                    pins={myJobs
                                        .map((job) => ({
                                            id: job.id,
                                            title: job.service_type,
                                            address: job.address,
                                            latitude: Number(job.latitude),
                                            longitude: Number(job.longitude),
                                            price: job.price || "45.00",
                                        }))
                                        .filter((p) => p.latitude && p.longitude)}
                                />
                            </div>
                        )}
                        {loading ? (
                            <div className="grid md:grid-cols-2 gap-4">
                                <Skeleton className="h-48 w-full rounded-xl" />
                                <Skeleton className="h-48 w-full rounded-xl" />
                            </div>
                        ) : myJobs.length > 0 ? (
                            <div className="grid md:grid-cols-2 gap-4">
                                <AnimatePresence>
                                    {myJobs.map((job, index) => (
                                        <motion.div
                                            key={job.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            transition={{ duration: 0.25, delay: index * 0.04 }}
                                        >
                                            <JobCard
                                                job={job}
                                                isMyJob={true}
                                                isBusy={busyJobId === job.id}
                                                onAccept={acceptJob}
                                                onComplete={handleCompleteClick}
                                                onConfirmPaid={confirmInPersonReceived}
                                                onChat={handleChat}
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-xl bg-card">
                                <p>You haven&apos;t accepted any jobs yet.</p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="reviews" className="space-y-4">
                        {loading ? (
                            <div className="space-y-4">
                                <Skeleton className="h-32 w-full rounded-xl" />
                                <Skeleton className="h-32 w-full rounded-xl" />
                            </div>
                        ) : reviews.length > 0 ? (
                            <AnimatePresence>
                                {reviews.map((review, index) => (
                                    <motion.div
                                        key={review.id}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ duration: 0.25, delay: index * 0.04 }}
                                    >
                                        <Card>
                                            <CardHeader className="pb-2">
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <div className="bg-primary/10 p-2 rounded-full">
                                                            <Briefcase className="h-4 w-4 text-primary" />
                                                        </div>
                                                        <div>
                                                            <p className="font-medium text-sm">
                                                                {review.reviewer?.email || "Homeowner"}
                                                            </p>
                                                            <div className="flex items-center gap-1">
                                                                {Array.from({ length: 5 }).map((_, i) => (
                                                                    <Star
                                                                        key={i}
                                                                        className={cn(
                                                                            "h-3 w-3",
                                                                            i < review.rating
                                                                                ? "fill-yellow-500 text-yellow-500"
                                                                                : "text-muted-foreground"
                                                                        )}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">
                                                        {new Date(review.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-sm text-muted-foreground">
                                                    &quot;{review.comment}&quot;
                                                </p>
                                            </CardContent>
                                        </Card>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-xl bg-card">
                                <p>No reviews yet. Complete jobs to earn reviews!</p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="profile" className="max-w-md mx-auto">
                        {profileUser ? (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Profile &amp; Payout Settings</CardTitle>
                                    <CardDescription>
                                        Manage your public profile and Venmo handle for in-person jobs.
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

                                    <form onSubmit={handleSaveVenmo} className="space-y-3 pt-4 border-t">
                                        <Label htmlFor="venmo-handle" className="flex items-center gap-1.5">
                                            <Smartphone className="h-4 w-4 text-sky-500" /> Venmo Handle
                                        </Label>
                                        <div className="flex gap-2">
                                            <div className="relative flex-1">
                                                <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">
                                                    @
                                                </span>
                                                <Input
                                                    id="venmo-handle"
                                                    placeholder="your-venmo-handle"
                                                    className="pl-7"
                                                    value={venmoInput}
                                                    onChange={(e) => setVenmoInput(e.target.value)}
                                                />
                                            </div>
                                            <Button type="submit" disabled={savingVenmo}>
                                                {savingVenmo ? "Saving..." : "Save"}
                                            </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Shown to homeowners on completed Venmo jobs so they can pay you with one tap.
                                        </p>
                                    </form>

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

            <ChatDialog
                open={isChatOpen}
                onOpenChange={setIsChatOpen}
                serviceRequestId={chatRequestId}
                currentUserId={userId}
            />

            <CompleteJobDialog
                jobId={completingJobId}
                open={isCompleteDialogOpen}
                onOpenChange={setIsCompleteDialogOpen}
                onSuccess={completeJob}
            />
        </div>
    );
}
