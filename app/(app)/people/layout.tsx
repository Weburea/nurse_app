import { RequirePermission } from "@/components/require-permission";

/** Every People page holds health details: nurse only, checked on the server. */
export default function PeopleLayout({ children }: LayoutProps<"/people">) {
  return <RequirePermission permission="seeHealthProfiles">{children}</RequirePermission>;
}
