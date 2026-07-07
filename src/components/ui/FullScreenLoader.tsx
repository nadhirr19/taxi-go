import { Spinner } from '@/components/ui/Spinner';

/** Centered loader for full-page loading (route suspense, auth resolution). */
export function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-surface text-brand">
      <Spinner size="lg" label="Loading" />
    </div>
  );
}
