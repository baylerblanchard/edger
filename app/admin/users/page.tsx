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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/toast-provider";

interface User {
    id: number;
    email: string;
    role: string;
    created_at: string;
}

export default function UsersPage() {
    const { toast } = useToast();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const res = await apiFetch("/admin/users");
                if (res.ok) {
                    const data = await res.json();
                    setUsers(data);
                }
            } catch (err) {
                console.error(err);
                toast.error("Failed to load users.");
            } finally {
                setLoading(false);
            }
        };

        fetchUsers();
    }, [toast]);

    const handleConfirmDelete = async () => {
        if (!deletingUser) return;
        setIsDeleting(true);

        try {
            const res = await apiFetch(`/admin/users/${deletingUser.id}`, {
                method: "DELETE",
            });

            if (res.ok) {
                setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
                toast.success(`Removed ${deletingUser.email}.`);
                setDeletingUser(null);
            } else {
                toast.error("Failed to delete user.");
            }
        } catch (err) {
            console.error(err);
            toast.error("An error occurred while deleting the user.");
        } finally {
            setIsDeleting(false);
        }
    };

    if (loading) return <div className="text-muted-foreground">Loading users...</div>;

    return (
        <div className="space-y-6">
            <h2 className="font-display text-3xl font-bold tracking-tight">Users</h2>

            <div className="rounded-md border overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>ID</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Joined</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {users.map((user) => (
                            <TableRow key={user.id}>
                                <TableCell>{user.id}</TableCell>
                                <TableCell>{user.email}</TableCell>
                                <TableCell>
                                    <Badge
                                        variant={
                                            user.role === "admin"
                                                ? "default"
                                                : user.role === "provider"
                                                  ? "secondary"
                                                  : "outline"
                                        }
                                    >
                                        {user.role}
                                    </Badge>
                                </TableCell>
                                <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                                <TableCell className="text-right">
                                    {user.role !== "admin" && (
                                        <Button
                                            variant="destructive"
                                            size="icon"
                                            onClick={() => setDeletingUser(user)}
                                            aria-label={`Delete ${user.email}`}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            <Dialog
                open={!!deletingUser}
                onOpenChange={(open) => !open && setDeletingUser(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete User?</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to permanently delete{" "}
                            <span className="font-medium text-foreground">{deletingUser?.email}</span>?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setDeletingUser(null)}
                            disabled={isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmDelete}
                            disabled={isDeleting}
                        >
                            {isDeleting ? "Deleting..." : "Delete User"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
