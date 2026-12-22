import { Logo } from "@/components/ui/logo";

/** Sign-in, invite and reset pages: no menu, just the form in the middle. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center px-4 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] md:justify-center">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Logo className="self-center" size={48} />
        {children}
      </div>
    </main>
  );
}
