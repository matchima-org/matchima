'use client';
import { useEffect, useState } from 'react';

/**
 * GET form that applies itself when a control changes (UI-Web-Needs has no apply button). Without JavaScript the
 * submit button stays, so the filter still works.
 */
export function AutoForm({
  action,
  className,
  button,
  children,
}: {
  action: string;
  className?: string;
  button: React.ReactNode;
  children: React.ReactNode;
}) {
  const [js, setJs] = useState(false);
  useEffect(() => setJs(true), []);
  return (
    <form action={action} className={className} onChange={(e) => e.currentTarget.requestSubmit()}>
      {children}
      {!js && button}
    </form>
  );
}
