import { memo, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

// Encode a rounded surface’s inward normals in R/G. The rounded shoulder bends the
// background the most, while the center and the outer silhouette stay still.
// Reuse identical controls' maps and bound the cache during live resizes.
const maps = new Map<string, { src: string; width: number; height: number }>();
function displacement(width: number, height: number, corner: number) {
  const radius = Math.min(corner, width / 2, height / 2);
  const key = [width, height, radius].join("/");
  if (maps.has(key)) return maps.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pixels = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - Math.max(radius, Math.min(width - radius, x + 0.5));
      const dy = y + 0.5 - Math.max(radius, Math.min(height - radius, y + 0.5));
      const distance = Math.hypot(dx, dy);
      const t = Math.max(0, 1 - distance / radius);
      const bend =
        (125 * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t) ** 2) /
        (distance || 1);
      const i = 4 * (y * width + x);
      pixels.data[i] = 128 - dx * bend;
      pixels.data[i + 1] = 128 - dy * bend;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const map = { src: canvas.toDataURL(), width, height };
  if (maps.size >= 32) maps.delete(maps.keys().next().value!);
  maps.set(key, map);
  return map;
}

// Only recompute on size changes. No WebGL context or animation loop needed.
export function Lens({
  strength = 14,
  corner = Infinity,
}: {
  strength?: number;
  corner?: number;
}) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<HTMLSpanElement>(null);
  const [map, setMap] = useState<ReturnType<typeof displacement>>();
  useEffect(() => {
    if (
      !ref.current ||
      !window.ResizeObserver ||
      !CSS.supports("backdrop-filter", "url(#lens)")
    )
      return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height)
        setMap(displacement(Math.round(width), Math.round(height), corner));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [corner]);
  return (
    <span
      aria-hidden="true"
      className="lens"
      ref={ref}
      style={map ? { backdropFilter: "url(#" + id + ")" } : undefined}
    >
      {map && (
        <svg width="0" height="0" className="filter">
          <filter
            id={id}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={map.src}
              width={map.width}
              height={map.height}
              preserveAspectRatio="none"
              result="normals"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="normals"
              scale={strength}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}
    </span>
  );
}

const courses = [
  "M-70 55 C236 -25 196 316 38 469 S-65 765 243 964",
  "M-60 753 C132 365 364 704 725 528 S1355 314 1514 15",
  "M684 -88 C953 168 1345 -45 1447 252 S1165 651 1512 824",
  "M-40 787 C410 1015 705 708 1015 851 S1364 845 1513 559",
];
export const Beams = memo(function Beams({ busy }: { busy: boolean }) {
  const reduced = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current!;
    function sync() {
      if (busy || reduced || document.hidden) el.pauseAnimations();
      else el.unpauseAnimations();
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [busy, reduced]);
  return (
    <svg
      className="beams"
      ref={svg}
      viewBox="0 0 1440 920"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="glow">
          <stop stopColor="var(--lime)" stopOpacity=".72" />
          <stop offset="1" stopColor="var(--lime)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {courses.map((d, i) => {
        const timing = {
          dur: 18 + i * 3 + "s",
          begin: [-4, -20, -10, -19][i] + "s",
          repeatCount: "indefinite",
        };
        return (
          <g key={d}>
            {[-2, -1, 0, 1, 2].map((j) => (
              <path
                key={j}
                d={d}
                transform={`translate(${j * (i % 2 ? 7 : 14)} ${j * (i % 2 ? 15 : -9)})`}
                fill="none"
                stroke={j ? "var(--trace)" : "var(--spine)"}
                strokeOpacity={0.23 - Math.abs(j) * 0.05}
                vectorEffect="non-scaling-stroke"
                strokeWidth=".85"
              />
            ))}
            {!reduced && (
              <>
                <path
                  className="beam-light"
                  d={d}
                  fill="none"
                  stroke="var(--lime)"
                  strokeOpacity=".67"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="1.5"
                  pathLength="1000"
                  strokeDasharray="48 952"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="48"
                    to="-952"
                    {...timing}
                  />
                </path>
                <g>
                  <animateMotion path={d} rotate="auto" {...timing} />
                  <ellipse rx="29" ry="7" fill="url(#glow)" opacity=".42" />
                  <circle r="12" fill="url(#glow)" />
                  <circle r="3" fill="var(--lime)" stroke="#fff" />
                </g>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
});
