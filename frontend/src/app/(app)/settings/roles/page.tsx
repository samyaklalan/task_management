import type { Metadata } from "next";

import { RolesSettings } from "@/components/settings/roles-settings";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function RolesPage() {
  return <RolesSettings />;
}
