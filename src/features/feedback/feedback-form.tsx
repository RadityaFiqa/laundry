"use client";
import { useMutation } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FeedbackTopic } from "@/modules/feedback/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { TOPIC_LABEL } from "./labels";

const STARS = [1, 2, 3, 4, 5];

export function FeedbackForm({ code }: { code: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const submit = useMutation(
    trpc.feedback.submit.mutationOptions({
      onSuccess: () => router.replace(`/t/${code}/feedback/sent`),
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        submit.mutate({
          code,
          rating,
          topics: form.getAll("topic") as FeedbackTopic[],
          comment: String(form.get("comment")),
        });
      }}
    >
      <fieldset>
        <legend className="w-full text-center font-bold text-2xl">Bagaimana cuciannya?</legend>
        <div className="mt-2 flex justify-center gap-1">
          {STARS.map((value) => (
            <label
              key={value}
              className="relative grid size-14 cursor-pointer place-items-center rounded-md has-focus-visible:outline-3 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                aria-label={`${value} bintang`}
                className="absolute inset-0 cursor-pointer opacity-0"
                checked={rating === value}
                onChange={() => setRating(value)}
              />
              <Star
                aria-hidden
                size={42}
                className={cn("text-text", value <= rating && "fill-highlight")}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 font-semibold text-[15px]">Apa yang paling terasa?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TOPIC_LABEL) as FeedbackTopic[]).map((topic) => (
            <label
              key={topic}
              className="relative grid min-h-12 cursor-pointer place-items-center rounded-md border border-border bg-surface font-semibold text-[15px] has-checked:border-primary has-checked:bg-surface-blue has-focus-visible:outline-3 has-focus-visible:outline-primary"
            >
              <input
                type="checkbox"
                name="topic"
                value={topic}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {TOPIC_LABEL[topic]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5 font-semibold text-[15px]">
        Cerita singkat (opsional)
        <textarea
          name="comment"
          rows={3}
          maxLength={1000}
          placeholder="Yang bagus, atau yang perlu kami perbaiki"
          className="rounded-md border border-border-control bg-surface p-3.5 font-normal text-base placeholder:text-text-muted"
        />
      </label>
      <FormError message={errorMessage(submit.error)} />
      <ActionBar>
        <Button type="submit" disabled={rating === 0 || submit.isPending || submit.isSuccess}>
          {rating === 0 ? "Pilih bintang dulu" : "Kirim feedback"}
        </Button>
      </ActionBar>
    </form>
  );
}
