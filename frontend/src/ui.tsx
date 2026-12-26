import { useEffect, useState, type ReactNode, type PointerEvent } from "react";
import { Lens } from "./Optics";
import { motion, useSpring, useReducedMotion, animate } from "motion/react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { fmt } from "./data";

export function Counter({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const [n, set] = useState(value);
  useEffect(() => {
    if (!reduced) {
      const a = animate(0, value, {
        duration: 0.5,
        onUpdate: (x) => set(Math.round(x)),
      });
      return () => a.stop();
    }
  }, [value, reduced]);
  return <>{fmt(n)}</>;
}
export function reflect(e: PointerEvent<HTMLElement>) {
  if (
    e.pointerType === "touch" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const el = e.currentTarget,
    rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width,
    y = (e.clientY - rect.top) / rect.height;
  el.style.setProperty("--mx", x * 100 + "%");
  el.style.setProperty("--my", y * 100 + "%");
  el.style.setProperty("--rx", (0.5 - y) * 5 + "deg");
  el.style.setProperty("--ry", (x - 0.5) * 5 + "deg");
  return { x, y };
}
export function Hint({ children }: { children: string }) {
  return (
    <span className="glass optic hint" aria-hidden="true">
      <Lens strength={9} />
      {children}
    </span>
  );
}

export function Indicator({ group }: { group: string }) {
  return (
    <motion.span
      aria-hidden="true"
      className="indicator glass optic"
      layoutId={group}
      transition={{ type: "spring", stiffness: 465, damping: 35 }}
    >
      <Lens strength={11} />
    </motion.span>
  );
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className} onPointerMove={reflect}>
      {children}
    </section>
  );
}
export function Heading({
  icon: Icon,
  children,
  to,
}: {
  icon: LucideIcon;
  children: string;
  to?: string;
}) {
  return (
    <div className="heading">
      <Icon size={21} strokeWidth={1.9} />
      <h2>{children}</h2>
      {to && (
        <Link
          className="round glass optic"
          onPointerMove={reflect}
          to={to}
          aria-label={"Open " + children}
        >
          <Lens /> <ArrowUpRight size={18} />
        </Link>
      )}
    </div>
  );
}
export function Button({
  children,
  onClick,
  disabled = false,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const spring = { stiffness: 390, damping: 24 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  function release() {
    x.set(0);
    y.set(0);
  }
  useEffect(() => {
    if (disabled || reduced) {
      x.jump(0);
      y.jump(0);
    }
  }, [disabled, reduced, x, y]);
  return (
    <div className="action-well">
      <motion.button
        style={{ x, y }}
        whileHover={
          disabled || reduced ? undefined : { scaleX: 1.014, scaleY: 1.045 }
        }
        whileTap={
          disabled || reduced
            ? undefined
            : { scaleX: 1.018, scaleY: 0.91, y: 2 }
        }
        transition={{ type: "spring", ...spring }}
        className={"glass action " + className}
        disabled={disabled}
        onPointerMove={(e) => {
          if (disabled || reduced || e.pointerType === "touch") return;
          const position = reflect(e);
          if (!position) return;
          x.set((position.x - 0.5) * 8);
          y.set((position.y - 0.5) * 5 - 2);
        }}
        onPointerLeave={release}
        onClick={onClick}
      >
        <Lens strength={24} />
        <span className="meniscus" aria-hidden="true" />
        {children}
      </motion.button>
    </div>
  );
}
export function Title({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="page-title">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}
export function Meter({
  value,
  dark = false,
}: {
  value: number;
  dark?: boolean;
}) {
  return (
    <div className="meter">
      <motion.div
        className={dark ? "dark" : ""}
        initial={{ scaleX: 0 }}
        style={{ transformOrigin: "left" }}
        animate={{ scaleX: value }}
        transition={{ duration: 0.35 }}
      />
    </div>
  );
}
