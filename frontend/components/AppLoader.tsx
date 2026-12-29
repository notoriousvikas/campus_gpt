'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export function LoaderVisual() {
  return (
    <div className="loader-backdrop fixed inset-0 z-[100] flex flex-col items-center justify-center px-6">
      {/* Precision orbital ring loader */}
      <div className="relative mb-8 flex h-[76px] w-[76px] items-center justify-center">
        <div className="loader-ring-outer" />
        <div className="loader-ring-inner" />
        <div className="loader-core-dot" />
      </div>

      {/* Crisp wordmark + subtle label */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <span className="text-xl font-semibold tracking-[-0.025em] text-foreground">
          CampusGPT
        </span>
        <span className="mt-1.5 text-xs font-medium tracking-[0.14em] uppercase text-muted-foreground">
          CIT Admissions
        </span>
      </motion.div>

      {/* Traveling hairline progress shimmer */}
      <div className="loader-progress-track mt-7">
        <div className="loader-progress-fill" />
      </div>
    </div>
  );
}

/**
 * Full-screen animated entrance loader shown while the app hydrates on initial load.
 */
export function AppLoader() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const finish = () => {
      const timer = window.setTimeout(() => setVisible(false), 900);
      return timer;
    };

    let timeoutId: number | undefined;
    if (document.readyState === 'complete') {
      timeoutId = finish();
    } else {
      const onLoad = () => {
        timeoutId = finish();
      };
      window.addEventListener('load', onLoad, { once: true });
      // Failsafe so loader never hangs on slow assets
      const fallback = window.setTimeout(() => setVisible(false), 2200);
      return () => {
        window.removeEventListener('load', onLoad);
        window.clearTimeout(fallback);
        if (timeoutId) window.clearTimeout(timeoutId);
      };
    }

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="campusgpt-app-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100]"
          aria-live="polite"
          aria-label="Loading CampusGPT"
        >
          <LoaderVisual />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
