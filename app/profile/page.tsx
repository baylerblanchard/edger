"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { ArrowLeft, User as UserIcon, Mail, Smartphone } from "lucide-react";
import { apiFetch, getAuthToken, getCurrentUserId, getDashboardPathForRole } from "@/lib/api";
import { useToast } from "@/components/toast-provider";

interface UserProfile {
    id: number;
    email: string;
    role: string;
    created_at: string;
    venmo_handle?: string | null;
    profile_picture_url?: string | null;
}

export default function ProfilePage() {
    const router = useRouter();
    const { toast } = useToast();
    const [user, setUser] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [venmoInput, setVenmoInput] = useState("");
    const [savingVenmo, setSavingVenmo] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        const token = getAuthToken();
        const userId = getCurrentUserId();
        if (!token || !userId) {
            router.push("/login");
            return;
        }

        const fetchUser = async () => {
            try {
                const res = await apiFetch(`/users/${userId}`);
                if (res.ok) {
                    const userData = await res.json();
                    setUser(userData);
                    setVenmoInput(userData.venmo_handle || "");
                }
            } catch (error) {
                console.error("Failed to fetch profile", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUser();
    }, [router]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleUpload = async () => {
        if (!selectedFile || !user) return;

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("user[profile_picture]", selectedFile);

            const res = await apiFetch(`/users/${user.id}`, {
                method: "PUT",
                body: formData,
            });

            if (res.ok) {
                const updatedUser = await res.json();
                setUser(updatedUser);
                setSelectedFile(null);
                setPreviewUrl(null);
                toast.success("Profile picture updated!");
            } else {
                toast.error("Failed to upload profile picture.");
            }
        } catch (error) {
            console.error("Error uploading", error);
            toast.error("An unexpected error occurred while uploading.");
        } finally {
            setUploading(false);
        }
    };

    const handleSaveVenmo = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;

        setSavingVenmo(true);
        try {
            const res = await apiFetch(`/users/${user.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    user: { venmo_handle: venmoInput.trim() },
                }),
            });

            if (res.ok) {
                const updatedUser = await res.json();
                setUser(updatedUser);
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

    if (loading) return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
    if (!user) return <div className="p-8 text-center text-muted-foreground">User not found</div>;

    const backPath = getDashboardPathForRole(user.role);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background p-4 md:p-8">
            <div className="max-w-md mx-auto">
                <Button variant="ghost" className="mb-4 pl-0 hover:bg-transparent hover:text-primary" asChild>
                    <Link href={backPath} className="flex items-center gap-2">
                        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
                    </Link>
                </Button>

                <Card>
                    <CardHeader>
                        <CardTitle>Profile Settings</CardTitle>
                        <CardDescription>Manage your account details and public profile.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex flex-col items-center gap-4">
                            <Avatar className="h-24 w-24 border-2 border-primary/10">
                                <AvatarImage src={previewUrl || user.profile_picture_url || undefined} alt={user.email} />
                                <AvatarFallback className="text-2xl bg-primary/5">
                                    {user.email?.[0]?.toUpperCase()}
                                </AvatarFallback>
                            </Avatar>

                            <div className="grid w-full max-w-sm items-center gap-1.5">
                                <Label htmlFor="picture">Profile Picture</Label>
                                <Input id="picture" type="file" onChange={handleFileChange} accept="image/*" />
                            </div>

                            {selectedFile && (
                                <Button onClick={handleUpload} disabled={uploading}>
                                    {uploading ? "Uploading..." : "Save New Picture"}
                                </Button>
                            )}
                        </div>

                        {user.role === "provider" && (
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
                            </form>
                        )}

                        <div className="space-y-4 pt-4 border-t">
                            <div className="grid gap-2">
                                <Label>Email</Label>
                                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50 text-muted-foreground">
                                    <Mail className="h-4 w-4" />
                                    <span>{user.email}</span>
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>Role</Label>
                                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50 text-muted-foreground capitalize">
                                    <UserIcon className="h-4 w-4" />
                                    <span>{user.role}</span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="justify-between border-t pt-4">
                        <p className="text-xs text-muted-foreground">
                            Member since {new Date(user.created_at).toLocaleDateString()}
                        </p>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}
