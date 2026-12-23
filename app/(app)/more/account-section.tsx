import { and, eq, ne } from "drizzle-orm";
import { KeyRound, ListChecks, UserPlus, UserRound } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusLabel } from "@/components/ui/status-label";
import { requireUser } from "@/lib/auth/session";
import { INVITE_HOURS, RESET_HOURS } from "@/lib/auth/links";
import { db } from "@/lib/db/client";
import { appUsers } from "@/lib/db/schema";
import { makeInviteLink, makeResetLink } from "./actions";
import { LinkMaker } from "./link-maker";
import { SignOutButtons } from "./sign-out-buttons";

const ROLE_WORDS = { nurse: "Nurse", head: "Head of department" } as const;

export async function AccountSection() {
  const user = await requireUser();
  const others =
    user.role === "nurse"
      ? await db
          .select({ id: appUsers.id, name: appUsers.fullName, role: appUsers.role })
          .from(appUsers)
          .where(and(eq(appUsers.active, true), ne(appUsers.id, user.id)))
          .orderBy(appUsers.fullName)
      : [];

  return (
    <>
      <Card>
        <CardHeader title="Your account" icon={<UserRound />} />
        <div className="mb-4 flex flex-col gap-1">
          <p className="text-body font-semibold text-ink">{user.name}</p>
          <p className="text-label text-muted">{user.email}</p>
          <div className="mt-1">
            <StatusLabel tone="info">{ROLE_WORDS[user.role]}</StatusLabel>
          </div>
        </div>
        <SignOutButtons />
      </Card>

      {user.role === "nurse" && (
        <Card>
          <CardHeader title="Quick choices" icon={<ListChecks />} />
          <p className="mb-4 text-body text-muted">
            The complaints, places, causes, first aid and follow-up buttons on New visit. Add your own, rename, reorder or hide them.
          </p>
          <LinkButton href="/more/quick-choices" variant="secondary">
            Edit quick choices
          </LinkButton>
        </Card>
      )}

      {user.role === "nurse" && (
        <Card>
          <CardHeader title="Invite the head of department" icon={<UserPlus />} />
          <p className="mb-4 text-body text-muted">
            Makes a link to send yourself, for example on WhatsApp. The head opens it, chooses a password and can then
            read reports. It works once and expires after {INVITE_HOURS} hours.
          </p>
          <LinkMaker buttonLabel="Make invite link" forWhom="the head of department" makeLink={makeInviteLink} />
        </Card>
      )}

      {user.role === "nurse" && (
        <Card>
          <CardHeader title="Password reset links" icon={<KeyRound />} />
          <p className="mb-4 text-body text-muted">
            If someone forgets their password, make a reset link for them. It works once and expires after{" "}
            {RESET_HOURS} hours. They will be signed out everywhere when they use it.
          </p>
          {others.length === 0 ? (
            <p className="text-body text-muted">No other users yet. Invite the head of department first.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {others.map((other) => (
                <li key={other.id} className="flex flex-col gap-2 rounded-control bg-strip p-4">
                  <p className="text-body font-semibold text-ink">
                    {other.name}{" "}
                    <span className="font-normal text-muted">
                      ({other.role === "head" ? ROLE_WORDS.head : ROLE_WORDS.nurse})
                    </span>
                  </p>
                  <LinkMaker
                    buttonLabel="Make reset link"
                    forWhom={other.name}
                    makeLink={makeResetLink.bind(null, other.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
