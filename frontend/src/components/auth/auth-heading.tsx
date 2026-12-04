import type { ReactNode } from "react";

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-1.5">
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {children && <p className="text-sm text-zinc-600">{children}</p>}
    </div>
  );
}