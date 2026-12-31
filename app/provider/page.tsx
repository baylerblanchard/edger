"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Calendar, CheckCircle2, Briefcase, Star, MessageCircle, User as UserIcon, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChatDialog } from "@/components/chat-dialog";
import { NotificationsMenu } from "@/components/notifications-menu";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompleteJobDialog } from "@/components/complete-job-dialog";
import { JobsMap } from "@/components/jobs-map";
import { useRouter } from "next/navigation";
import { apiFetch, clearAuthSession, getAuthToken, getCurrentUserId, getStoredUser } from "@/lib/api";

interface Job {
    id: number;
    service_type: string;
    address: string;
    scheduled_date: string;
    status: string;
    provider_id?: number;
    price?: string;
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
    profile_picture_url?: string | null;
}

export default function ProviderDashboard() {
    const router = useRouter();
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
    const [profileUploading, setProfileUploading] = useState(false);
    const [profileStatus, setProfileStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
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
        } finally {
            setLoading(false);
        }
    }, [router]);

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
                await fetchJobs();
            } else {
                console.error("Failed to accept job");
            }
        } catch (err) {
            console.error("Error accepting job:", err);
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
                await fetchJobs();
            }
        } catch (err) {
            console.error("Error completing job:", err);
        }
    };

    const handleCompleteClick = (jobId: number) => {
        setCompletingJobId(jobId);
        setIsCompleteDialogOpen(true);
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

    interface JobCardProps {
        job: Job;
        isMyJob: boolean;
        isBusy: boolean;
        onAccept: (id: number) => void;
        onComplete: (id: number) => void;
        onChat: (id: number) => void;
    }

    const JobCard = ({ job, isMyJob, isBusy, onAccept, onComplete, onChat }: JobCardProps) => (
        <motion.div whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
            <Card className="overflow-hidden hover:shadow-lg transition-shadow">
                <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                        <div className="space-y-1">
                            <CardTitle className="text-lg capitalize">
                                {job.service_type === "mowing" ? "Lawn Mowing" : job.service_type}
                            </CardTitle>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <MapPin className="h-3 w-3" /> {job.address}
                            </p>
                        </div>
                        <div className="text-right">
                            <span className="text-lg font-bold text-green-600 dark:text-green-400">
                                ${job.price || "45.00"}
                            </span>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="pb-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                        <Calendar className="h-4 w-4" /> {job.scheduled_date}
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
                    </div>
                </CardContent>
                <CardFooter className="pt-2 bg-slate-50 dark:bg-slate-900/50">
                    {isMyJob ? (
                        job.status === "completed" ? (
                            <Button className="w-full" variant="outline" disabled>
                                <CheckCircle2 className="mr-2 h-4 w-4" /> Completed
                            </Button>
                        ) : (
                            <div className="flex gap-2 w-full">
                                <Button
                                    className="flex-1"
                                    variant="default"
                                    onClick={() => onComplete(job.id)}
                                >
                                    Mark Complete
                                </Button>
                                <Button variant="secondary" size="icon" onClick={() => onChat(job.id)}>
                                    <MessageCircle className="h-4 w-4" />
                                </Button>
                            </div>
                        )
                    ) : (
                        <Button className="w-full" disabled={isBusy} onClick={() => onAccept(job.id)}>
                            {isBusy ? "Accepting..." : "Accept Job"}
                        </Button>
                    )}
                </CardFooter>
            </Card>
        </motion.div>
    );

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background">
            <header className="bg-white dark:bg-card border-b sticky top-0 z-10">
                <div className="container flex h-16 items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 font-bold text-xl text-primary">
                        <span>Edger</span>{" "}
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Pro</span>
                    </Link>
                    <div className="flex items-center gap-2 sm:gap-4">
                        <ThemeToggle />
                        <NotificationsMenu />
                        <div className="text-right hidden sm:block">
                            <div className="text-sm font-medium text-muted-foreground">
                                My Earnings: ${earnings.toFixed(2)}
                            </div>
                            {rating > 0 && (
                                <div className="text-xs font-bold text-yellow-500 flex items-center justify-end gap-1">
                                    <Star className="h-3 w-3 fill-yellow-500" /> {rating} Rating
                                </div>
                            )}
                        </div>
                        <Button size="sm" variant="outline" onClick={() => setActiveTab("profile")}>
                            Profile
                        </Button>
                        <Button size="sm" variant="outline" onClick={handleLogout}>
                            Log out
                        </Button>
                    </div>
                </div>
            </header>

            <main className="container py-8 max-w-4xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                    <h1 className="text-2xl font-bold">Provider Dashboard</h1>
                    <div className="sm:hidden text-sm font-medium text-muted-foreground">
                        Earnings: ${earnings.toFixed(2)}
                    </div>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-4 mb-6">
                        <TabsTrigger value="available" className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4" /> <span className="hidden sm:inline">Available Jobs</span>
                            <span className="sm:hidden">Jobs</span>
                        </TabsTrigger>
                        <TabsTrigger value="schedule" className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4" /> <span className="hidden sm:inline">My Schedule</span>
                            <span className="sm:hidden">Schedule</span>
                        </TabsTrigger>
                        <TabsTrigger value="reviews" className="flex items-center gap-2">
                            <Star className="h-4 w-4" /> Reviews
                        </TabsTrigger>
                        <TabsTrigger value="profile" className="flex items-center gap-2">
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
                                            transition={{ duration: 0.3, delay: index * 0.05 }}
                                        >
                                            <JobCard
                                                job={job}
                                                isMyJob={false}
                                                isBusy={busyJobId === job.id}
                                                onAccept={acceptJob}
                                                onComplete={handleCompleteClick}
                                                onChat={handleChat}
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-lg bg-card">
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
                                            transition={{ duration: 0.3, delay: index * 0.05 }}
                                        >
                                            <JobCard
                                                job={job}
                                                isMyJob={true}
                                                isBusy={busyJobId === job.id}
                                                onAccept={acceptJob}
                                                onComplete={handleCompleteClick}
                                                onChat={handleChat}
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        ) : (
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-lg bg-card">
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
                                        transition={{ duration: 0.3, delay: index * 0.05 }}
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
                            <div className="text-center py-10 text-muted-foreground border-2 border-dashed rounded-lg bg-card">
                                <p>No reviews yet. Complete jobs to earn reviews!</p>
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
