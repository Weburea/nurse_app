import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { can, type Permission } from "@/lib/auth/roles";
import { requireUser } from "@/lib/auth/session";

/**
 * Wraps a whole area (People, visits). The role is checked on the server before
 * anything inside renders, so typing the address does not reveal the content.
 */
export async function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const user = await requireUser();
  if (can(user.role, permission)) return <>{children}</>;

  return (
    <Card>
      <EmptyState
        icon={<ShieldCheck />}
        title="This area is for the school nurse"
        text="Health details are only shown to the nurse. Your reports are in Reports."
        action={<LinkButton href="/reports">Go to Reports</LinkButton>}
      />
    </Card>
  );
}
