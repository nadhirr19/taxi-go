import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

/**
 * Inner content wrapper for screens that live inside CustomerLayout (which
 * already supplies the max-width and bottom-tab spacing). Adds top safe-area
 * padding and a mount transition only.
 */
export function AppScreen({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={cn('px-5 pt-[calc(env(safe-area-inset-top)+1rem)]', className)}
    >
      {children}
    </motion.div>
  );
}
