import type { ReactNode } from "react";
import { Suspense } from "react";

import { ProjectLayout } from "@/components/project/project-layout";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <ProjectLayout>{children}</ProjectLayout>
    </Suspense>
  );
}