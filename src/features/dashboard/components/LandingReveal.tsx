import type { CSSProperties, ReactNode } from "react";
import { useLandingInView } from "./useLandingInView";

export function Reveal({
  children,
  delay = 0,
  y = 28,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.12);
  return (
    <div
      ref={ref}
      className={`zt-reveal ${className}`}
      data-seen={inView}
      style={{ "--delay": `${delay}ms`, "--lift": `${y}px` } as CSSProperties}
    >
      {children}
    </div>
  );
}
