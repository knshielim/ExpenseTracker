import type { ReactNode } from 'react';
import { useEffect } from 'react';

export function PageHeader({
  title,
  description,
  actions,
  docTitle,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  docTitle?: string;
}) {
  useEffect(() => {
    const t = docTitle ?? (typeof title === 'string' ? title : null);
    if (t) document.title = `${t} · Saku`;
  }, [title, docTitle]);
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-fg sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
