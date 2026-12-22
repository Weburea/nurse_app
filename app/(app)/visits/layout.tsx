import { RequirePermission } from "@/components/require-permission";

/** Logging and editing visits: nurse only, checked on the server. */
export default function VisitsLayout({ children }: LayoutProps<"/visits">) {
  return <RequirePermission permission="logAndEditVisits">{children}</RequirePermission>;
}
