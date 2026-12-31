"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";

interface ReviewDialogProps {
    serviceRequestId: number;
    onReviewSubmitted: () => void;
}

export function ReviewDialog({ serviceRequestId, onReviewSubmitted }: ReviewDialogProps) {
    const [open, setOpen] = useState(false);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (rating === 0) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const res = await apiFetch("/reviews", {
                method: "POST",
                body: JSON.stringify({
                    service_request_id: serviceRequestId,
                    review: {
                        rating,
                        comment,
                    },
                }),
            });

            if (res.ok) {
                setOpen(false);
                setRating(0);
                setComment("");
                onReviewSubmitted();
            } else {
                const errData = await res.json().catch(() => ({}));
                setError(errData.error || "Failed to submit review.");
            }
        } catch (err) {
            console.error("Error submitting review", err);
            setError("Unable to reach the server.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                    Leave Review
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Rate your service</DialogTitle>
                    <DialogDescription>
                        How was your experience? Your feedback helps improve the service.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="flex justify-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                type="button"
                                onClick={() => setRating(star)}
                                className="focus:outline-none transition-colors"
                            >
                                <Star
                                    className={cn(
                                        "h-8 w-8",
                                        star <= rating
                                            ? "fill-yellow-400 text-yellow-400"
                                            : "text-muted-foreground"
                                    )}
                                />
                            </button>
                        ))}
                    </div>
                    <Textarea
                        placeholder="Share details about your experience..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                    />
                    {error && <p className="text-sm text-destructive">{error}</p>}
                </div>
                <DialogFooter>
                    <Button onClick={handleSubmit} disabled={rating === 0 || isSubmitting}>
                        {isSubmitting ? "Submitting..." : "Submit Review"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
