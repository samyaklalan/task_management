import type { ReactNode } from "react";

/** Breadcrumb + title on the left, actions on the right (the design's page header). */
export function PageHeader({
  breadcrumb,
  title,
  description,
  actions,
}: {
  breadcrumb?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        {breadcrumb && <div className="text-[13px] text-zinc-600">{breadcrumb}</div>}
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-[26px]">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-zinc-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageContainer({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-8 sm:py-7">{children}</div>;
}
