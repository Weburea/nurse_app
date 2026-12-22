import { LinkIcon } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LINK_PROBLEMS } from "@/lib/auth/forms";
import type { LinkProblem as Problem } from "@/lib/auth/links";

/** Shown when an invite or reset link cannot be used. */
export function LinkProblem({ problem }: { problem: Problem }) {
  return (
    <EmptyState
      icon={<LinkIcon />}
      title="This link cannot be used"
      text={LINK_PROBLEMS[problem]}
      action={
        <LinkButton href="/sign-in" variant="secondary">
          Go to sign in
        </LinkButton>
      }
    />
  );
}
