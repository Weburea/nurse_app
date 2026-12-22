import Image from "next/image";
import { cn } from "@/lib/cn";

// The only place the logo file and app name are set. Replace them here.
const LOGO_SRC = "/brand/logo.svg";
export const APP_NAME = "School Nurse";

type LogoProps = {
  /** "mark" is the round symbol only. "full" adds the app name beside it. */
  variant?: "mark" | "full";
  size?: number;
  className?: string;
};

export function Logo({ variant = "full", size = 40, className }: LogoProps) {
  if (variant === "mark") {
    return <Image src={LOGO_SRC} alt={APP_NAME} width={size} height={size} className={className} />;
  }
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image src={LOGO_SRC} alt="" width={size} height={size} />
      <span className="text-card-title font-semibold text-navy">{APP_NAME}</span>
    </span>
  );
}
