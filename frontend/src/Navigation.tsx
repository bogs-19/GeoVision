import { useRef, useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutGrid,
  ScanLine,
  ChartNoAxesColumn,
  Database,
  Info,
  ArrowUpRight,
} from "lucide-react";
import { reflect, Indicator } from "./ui";
import { Lens } from "./Optics";

const routes = [
  ["/", "Dashboard", LayoutGrid],
  ["/classify", "Classify", ScanLine],
  ["/models", "Models", ChartNoAxesColumn],
  ["/dataset", "Dataset", Database],
  ["/about", "About", Info],
] as const;

export function DesktopNav() {
  return (
    <nav
      aria-label="Main"
      className="glass optic desktop-nav"
      onPointerMove={reflect}
    >
      <Lens />
      {routes.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} onPointerMove={reflect}>
          {({ isActive }) => (
            <>
              {isActive && <Indicator group="main-nav" />}
              <Icon size={17} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Bars({ expanded = false }: { expanded?: boolean }) {
  return (
    <span className="bars" aria-hidden="true">
      {[-1, 0, 1].map((i) => (
        <motion.span
          key={i}
          initial={expanded ? { y: i * 6 } : false}
          animate={{
            y: expanded ? 0 : i * 6,
            rotate: expanded ? i * 45 : 0,
            opacity: expanded && !i ? 0 : 1,
          }}
          transition={{ duration: 0.2 }}
        />
      ))}
    </span>
  );
}

export function Menu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const location = useLocation();
  useEffect(() => setOpen(false), [location]);
  function show() {
    dialog.current?.showModal();
    setOpen(true);
  }
  return (
    <>
      <button
        className="round glass optic menu-toggle"
        aria-label="Open navigation"
        aria-controls="site-menu"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={show}
        onPointerMove={reflect}
      >
        <Lens />
        <Bars />
      </button>
      <dialog
        ref={dialog}
        id="site-menu"
        aria-label="Site navigation"
        data-open={open}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) setOpen(false);
        }}
      >
        <div className="menu-anchor">
          <button
            className="round glass optic menu-toggle"
            onPointerMove={reflect}
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <Lens />
            <Bars expanded={open} />
          </button>
          <motion.nav
            aria-label="Pages"
            className="glass optic flyout"
            onPointerMove={reflect}
            initial={false}
            animate={open ? "shown" : "hidden"}
            variants={{
              hidden: { opacity: 0, y: -10, scale: 0.96 },
              shown: { opacity: 1, y: 0, scale: 1 },
            }}
            transition={{ duration: reduced ? 0 : 0.18 }}
            onAnimationComplete={(state) => {
              if (state === "hidden" && !open) dialog.current?.close();
            }}
          >
            <Lens corner={28} strength={21} />
            {routes.map(([to, label, Icon], i) => (
              <motion.div
                key={to}
                variants={{
                  hidden: { opacity: 0, y: -6 },
                  shown: { opacity: 1, y: 0 },
                }}
                transition={{
                  duration: reduced ? 0 : 0.14,
                  delay: open && !reduced ? i * 0.034 : 0,
                }}
              >
                <NavLink
                  to={to}
                  onPointerMove={reflect}
                  onClick={() => setOpen(false)}
                >
                  {location.pathname === to && <Indicator group="flyout" />}
                  <Icon size={19} />
                  {label}
                  <ArrowUpRight size={17} />
                </NavLink>
              </motion.div>
            ))}
          </motion.nav>
        </div>
      </dialog>
    </>
  );
}
