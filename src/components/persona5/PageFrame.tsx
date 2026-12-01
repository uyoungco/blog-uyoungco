import { animate } from 'motion';
import { useEffect, useRef, type ReactNode } from 'react';

declare global {
  interface Window {
    __p5ClientNav?: boolean;
  }
}

export default function PageFrame({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = main.current;
    const isClientNavigation = Boolean(window.__p5ClientNav);
    window.__p5ClientNav = false;
    if (!element || !isClientNavigation || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const animation = animate(
      element,
      { opacity: [0.35, 1], y: [10, 0] },
      { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
    );
    return () => animation.stop();
  }, []);

  return (
    <main ref={main} id="main" tabIndex={-1}>
      {children}
    </main>
  );
}
