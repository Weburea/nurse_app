import { Logo } from "@/components/ui/logo";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4">
      <Logo variant="mark" size={72} />
      <h1 className="text-title font-semibold text-navy">School Nurse App</h1>
    </main>
  );
}
