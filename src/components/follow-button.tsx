"use client";

import { StarIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";
import { toggleFollow, useFollowed } from "@/lib/follow";

/** Team page: follow / unfollow; followed teams show on the home page */
export function FollowButton({ teamId }: { teamId: number }) {
  const t = useT();
  const on = useFollowed().includes(teamId);
  return (
    <button
      type="button"
      onClick={() => toggleFollow(teamId)}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
        on ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground hover:bg-muted"
      }`}
    >
      <StarIcon className="size-4" fill={on ? "currentColor" : "none"} aria-hidden />
      {on ? t("Following") : t("Follow")}
    </button>
  );
}
