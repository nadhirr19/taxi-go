import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

interface ScreenProps {
  children: ReactNode;
  className?: string;
  /** Center content vertically (useful for auth / splash screens). */
  centered?: boolean;
}

/**
 * Standard page shell: full viewport height, safe-area aware for notched
 * phones, brand background, and a subtle mount transition. Every page renders
 * inside this so spacing and motion stay consistent across the three apps.
 */
export function Screen({ children, className, centered = false }: ScreenProps) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        'min-h-dvh w-full bg-surface text-ink',
        'px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]',
        'mx-auto max-w-screen-sm',
        centered && 'flex flex-col justify-center',
        className,
      )}
    >
      {children}
    </motion.main>
  );
}
