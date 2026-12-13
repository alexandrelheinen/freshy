import type { ReactNode } from 'react';
import { ROUTES } from '@freshy/ui';

/**
 * Full-document navigation to a place detail URL.
 * Cloudflare rewrites `/places/*` → `/places/detail`; Next.js client soft-nav
 * against that rewrite can throw a production Application error.
 */
export function PlaceLink({
  slug,
  className,
  children,
}: {
  slug: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={ROUTES.place(slug)} className={className}>
      {children}
    </a>
  );
}
