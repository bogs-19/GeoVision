import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { Lens } from "./Optics";
import { reflect, Hint } from "./ui";

const key = "geovision-theme";
const system = window.matchMedia("(prefers-color-scheme: dark)");

export function ThemeToggle() {
  const [night, setNight] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const reduced = useReducedMotion();

  // Only update the document palette. Classification and the globe stay mounted.
  function apply(dark: boolean) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#161719" : "#EBECEE");
    setNight(dark);
  }
  useEffect(() => {
    function followSystem() {
      try {
        if (!localStorage.getItem(key)) apply(system.matches);
      } catch {
        /* Keep the in-memory setting when storage is blocked. */
      }
    }
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null)
        apply(event.newValue ? event.newValue === "dark" : system.matches);
    }
    system.addEventListener("change", followSystem);
    window.addEventListener("storage", sync);
    return () => {
      system.removeEventListener("change", followSystem);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const Icon = night ? Sun : Moon;
  const label = night ? "Switch to Light Mode" : "Switch to Volcanic Night";
  return (
    <button
      className="round glass optic theme-toggle"
      aria-label={label}
      onPointerMove={reflect}
      onClick={() => {
        apply(!night);
        try {
          localStorage.setItem(key, night ? "light" : "dark");
        } catch {
          /* Storage is optional. */
        }
      }}
    >
      <Lens />
      <motion.span
        key={label}
        initial={
          reduced
            ? false
            : { rotate: night ? -80 : 80, scale: 0.45, opacity: 0 }
        }
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 21 }}
      >
        <Icon size={20} strokeWidth={1.8} />
      </motion.span>
      <Hint>{night ? "Light Mode" : "Volcanic Night"}</Hint>
    </button>
  );
}
