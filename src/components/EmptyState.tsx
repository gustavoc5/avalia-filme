import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  children?: ReactNode;
  actionHref?: string;
  actionLabel?: string;
};

export function EmptyState({
  title,
  children,
  actionHref,
  actionLabel,
}: Props) {
  return (
    <div className="empty-panel" role="status">
      <p className="empty-panel__mark" aria-hidden>
        ···
      </p>
      <h3 className="empty-panel__title">{title}</h3>
      {children ? <p className="empty-panel__copy">{children}</p> : null}
      {actionHref && actionLabel ? (
        <Link href={actionHref} className="btn-secondary empty-panel__action">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
