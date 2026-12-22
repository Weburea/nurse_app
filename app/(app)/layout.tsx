import { Suspense } from "react";
import Link from "next/link";
import { Bell, UserRound } from "lucide-react";
import { AppLoading } from "@/components/app-loading";
import { BottomNavPlaceholder, RoleBottomNav, RoleTopNav, TopNavPlaceholder } from "@/components/role-nav";
import { SignedInOnly } from "@/components/signed-in-only";
import { IconLink } from "@/components/ui/icon-button";
import { Logo } from "@/components/ui/logo";

const sidePadding = "pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-navy px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <header className="mx-auto hidden w-full max-w-6xl items-center justify-between gap-4 px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-2 md:flex">
        <Link href="/today" className="rounded-control">
          <Logo size={36} />
        </Link>
        <Suspense fallback={<TopNavPlaceholder />}>
          <RoleTopNav />
        </Suspense>
        <div className="flex gap-2">
          <IconLink href="/today" label="Check-backs" icon={<Bell />} />
          <IconLink href="/more" label="Your account" icon={<UserRound />} />
        </div>
      </header>

      <main
        id="main"
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] md:gap-6 md:px-6 md:pt-6 md:pb-10 ${sidePadding}`}
      >
        {/* Every screen here needs a signed-in user, checked on the server. */}
        <Suspense fallback={<AppLoading />}>
          <SignedInOnly>{children}</SignedInOnly>
        </Suspense>
      </main>

      <Suspense fallback={<BottomNavPlaceholder />}>
        <RoleBottomNav />
      </Suspense>
    </div>
  );
}
