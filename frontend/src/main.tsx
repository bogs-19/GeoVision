import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronDown,
  Cpu,
  Database,
  Globe2,
  Info,
  Layers,
  Orbit,
  Pause,
  Play,
  Server,
  TreePine,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/inter";
import "./style.css";
import "./theme.css";
import { ThemeToggle } from "./ThemeToggle";
import { Classifier } from "./Classifier";
import {
  data,
  models,
  labels,
  keys,
  image,
  readable,
  descriptions,
  count,
  fmt,
  pct,
  total,
  api,
  flaskEnabled,
  type Engine,
} from "./data";
import { DesktopNav, Menu } from "./Navigation";
import { Beams, Lens } from "./Optics";
import {
  Hint,
  Indicator,
  Counter,
  Heading,
  Meter,
  Panel,
  Title,
  reflect,
} from "./ui";

const Globe = lazy(() => import("./Globe"));
const Comparison = lazy(() => import("./Comparison"));
class CanvasBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Hero({ busy }: { busy: boolean }) {
  const reduced = useReducedMotion();
  const [paused, pause] = useState(!!reduced);
  useEffect(() => {
    if (reduced) pause(true);
  }, [reduced]);
  const [available, setAvailable] = useState(false);
  const [visible, setVisible] = useState(false);
  const hero = useRef<HTMLElement>(null);
  useEffect(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    setAvailable(!!gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    const observer = new IntersectionObserver((entries) =>
      setVisible(entries[0].isIntersecting),
    );
    observer.observe(hero.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="hero" ref={hero}>
      <div
        className="planet"
        role="img"
        aria-label="Rotating Earth. Drag to explore."
      >
        {available && (
          <CanvasBoundary>
            <Suspense fallback={null}>
              <Globe active={visible && !busy && !paused} />
            </Suspense>
          </CanvasBoundary>
        )}
      </div>
      <div className="hero-shade" />
      <svg className="orbit" viewBox="0 0 550 400" aria-hidden="true">
        <path
          d="M105 187 C-105 430 242 374 555 124"
          fill="none"
          stroke="url(#trail)"
        />
        <defs>
          <linearGradient id="trail">
            <stop stopColor="white" stopOpacity=".05" />
            <stop offset=".32" stopColor="white" stopOpacity=".65" />
            <stop offset="1" stopColor="white" stopOpacity=".26" />
          </linearGradient>
        </defs>
        <circle cx="209" cy="316" r="12" fill="#c4e326" opacity=".24" />
        <circle cx="209" cy="316" r="5" fill="#dbff38" />
      </svg>
      <div className="hero-copy">
        <div className="eyebrow">
          <Orbit size={18} /> Earth observation
        </div>
        <h1>
          Satellite image
          <br />
          classification<span>.</span>
        </h1>
        <p>
          Identify land cover across 10 classes with two deep learning models.
        </p>
        <Link className="glass hero-link" to="/dataset" onPointerMove={reflect}>
          <Lens />
          Explore dataset <ArrowUpRight size={18} />
        </Link>
      </div>
      {available && (
        <button
          className="round glass optic pause"
          onPointerMove={reflect}
          aria-label={paused ? "Resume rotation" : "Pause rotation"}
          onClick={() => pause(!paused)}
        >
          <Lens />
          <Hint>{paused ? "Resume rotation" : "Pause rotation"}</Hint>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
    </section>
  );
}
function Home({
  busy,
  setBusy,
  engine,
}: {
  busy: boolean;
  setBusy: (b: boolean) => void;
  engine: Engine;
}) {
  const [metric, setMetric] = useState<"accuracy" | "f1_score">("accuracy");
  return (
    <div className="bento">
      <Hero busy={busy} />
      <Classifier home busy={busy} setBusy={setBusy} engine={engine} />
      <Panel className="dataset tilt">
        <Heading to="/dataset" icon={Database}>
          EuroSAT RGB
        </Heading>
        <div className="stat">
          <Counter value={total} />
        </div>
        <p>Satellite images</p>
        <div className="mini-stats">
          <div>
            <b>{labels.length}</b>
            <small>Classes</small>
          </div>
          <div>
            <b>64 × 64</b>
            <small>Pixels</small>
          </div>
          <div>
            <b>RGB</b>
            <small>Channels</small>
          </div>
        </div>
      </Panel>
      <Panel className="performance tilt">
        <Heading icon={ChartNoAxesColumn} to="/models">
          Model performance
        </Heading>
        <div className="switch" onPointerMove={reflect}>
          {(["accuracy", "f1_score"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={metric === k}
              onClick={() => setMetric(k)}
            >
              {metric === k && <Indicator group="measure" />}
              {k === "accuracy" ? "Test accuracy" : "Macro F1"}
            </button>
          ))}
        </div>
        {[...keys].reverse().map((key) => (
          <div className="score" key={key}>
            <div className="spread">
              {models[key].model_name}
              <motion.b
                key={metric}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
              >
                {pct(models[key].evaluation[metric])}
              </motion.b>
            </div>
            <Meter
              dark={key === "custom_cnn"}
              value={models[key].evaluation[metric]}
            />
          </div>
        ))}
      </Panel>
      <Panel className="explorer tilt">
        <Heading icon={Layers} to="/dataset">
          Land cover
        </Heading>
        <div className="mosaic">
          {(["River", "Residential", "AnnualCrop", "Forest"] as const).map(
            (l) => (
              <Link key={l} to={"/dataset#" + l}>
                <img src={image(l)} alt="" />
                <span>{readable(l)}</span>
              </Link>
            ),
          )}
        </div>
      </Panel>
    </div>
  );
}
function Dataset() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash)
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ block: "center" });
  }, [hash]);
  return (
    <>
      <Title title="EuroSAT RGB">
        Explore {fmt(total)} Sentinel-2 satellite images of European landscapes.
        Each original tile is 64 × 64 pixels.
      </Title>
      <Panel className="split">
        <Heading icon={Database}>Dataset split</Heading>
        <div className="strip">
          {Object.entries(data.dataset_split).map(([name, v]) => (
            <div key={name} style={{ width: v.ratio * 100 + "%" }} />
          ))}
        </div>
        <div className="spread">
          {Object.entries(data.dataset_split).map(([name, v]) => (
            <div key={name}>
              <b>{fmt(v.count)}</b>
              <small>
                {name} · {100 * v.ratio}%
              </small>
            </div>
          ))}
        </div>
      </Panel>
      <div className="spread section-label">
        <h2>Land cover classes</h2>
        <a href={data.dataset_url}>
          Zenodo <ArrowUpRight size={16} />
        </a>
      </div>
      <p>
        These tiles come from the notebook’s sample figure. Select one to
        classify it.
      </p>
      <div className="categories">
        {labels.map((l) => (
          <article
            key={l}
            id={l}
            className="panel category"
            onPointerMove={reflect}
          >
            <Link to="/classify" state={{ label: l }}>
              <img alt={readable(l) + " satellite sample"} src={image(l)} />
              <div className="spread">
                <h2>{readable(l)}</h2>
                <ArrowUpRight />
              </div>
              <p>{descriptions[l]}</p>
              <small>
                {fmt(count(l))} images · {pct(count(l) / total)}
              </small>
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}
function About() {
  return (
    <>
      <Title title="About GeoVision">
        Satellite Image Classification Using Deep Learning for Land Use and Land
        Cover Recognition
      </Title>
      <div className="about">
        {(
          [
            [
              Globe2,
              "The project",
              "This machine learning practicum compares a network built from scratch with transfer learning for recognizing land use and land cover in EuroSAT RGB imagery. Select a satellite tile to see which classes each model finds most likely.",
            ],
            [
              TreePine,
              "Image preparation",
              "The notebook checks RGB dimensions, removes duplicate pixel hashes and splits each class into training, validation and test sets with seed 42. Images are resized bilinearly to 96 × 96. Random flips and rotations augment the training data.",
            ],
            [
              Layers,
              "Custom CNN",
              "Three blocks of paired 3 × 3 convolutions use 32, 64 and 128 filters with batch normalization, ReLU, pooling and dropout. Global average pooling and a 128-unit dense layer lead to a ten-class softmax. Pixel scaling to [0, 1] is built in.",
            ],
            [
              Cpu,
              "MobileNetV2",
              "The half-width ImageNet backbone transfers learned features to a new classification head. After three frozen epochs, training fine-tuned the final 20 layers except batch normalization at a lower learning rate. Inputs are rescaled internally to [−1, 1].",
            ],
            [
              ChartNoAxesColumn,
              "Evaluation",
              "Checkpoints were selected using validation loss. Test accuracy counts correct predictions across 4,050 held-out images. Macro precision, recall and F1 weight all ten classes equally. MobileNetV2 scored higher across these metrics.",
            ],
            [
              Info,
              "Limitations",
              "The models were evaluated on small European satellite tiles. Different resolutions, regions, seasons or ordinary photos may produce unreliable results. Softmax confidence can be high even when a prediction is wrong.",
            ],
          ] as const
        ).map(([Icon, h, t]) => (
          <Panel key={h}>
            <Heading icon={Icon}>{h}</Heading>
            <p>{t}</p>
          </Panel>
        ))}
      </div>
    </>
  );
}
function App() {
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState<Engine>("Browser");
  const [ready, setReady] = useState("Checking");
  useEffect(() => {
    let valid = true;
    setReady("Checking");
    const paths =
      engine === "Flask"
        ? [api + "/api/health"]
        : keys.map((k) => "/models/" + k + "/model.json");
    Promise.all(
      paths.map(async (path) => {
        const res = await fetch(path, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw Error();
        const doc = await res.json();
        if (
          engine === "Flask"
            ? doc.status !== "ok"
            : doc.format !== "graph-model"
        )
          throw Error();
        if (engine === "Browser") {
          const weights = await fetch(
            path.replace("model.json", "weights.bin"),
            { method: "HEAD", signal: AbortSignal.timeout(8000) },
          );
          // Chromium can report an unread HEAD stream as aborted. This drains
          // the empty response without downloading the actual weights.
          await weights.arrayBuffer();
          if (
            !weights.ok ||
            weights.headers.get("Content-Type")?.includes("text/html")
          )
            throw Error();
        }
      }),
    )
      .then(() => {
        if (valid) setReady("Ready");
      })
      .catch(() => {
        if (valid) setReady("Unavailable");
      });
    return () => {
      valid = false;
    };
  }, [engine]);
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location]);
  return (
    <div className="shell" data-busy={busy}>
      <Beams busy={busy} />
      <header className="top">
        <Link to="/" className="brand">
          <img src="/mark.svg" alt="" />
          GeoVision
        </Link>
        <DesktopNav />
        <div className="tools">
          <label className="engine glass optic" onPointerMove={reflect}>
            <Lens />
            <Hint>
              {engine === "Browser"
                ? "Images stay in this browser."
                : "Images are sent to the Flask server."}
            </Hint>
            <span className={"led " + ready} />
            {engine === "Browser" ? <Cpu size={18} /> : <Server size={18} />}
            <span>{engine} Mode</span>
            {flaskEnabled && (
              <>
                <ChevronDown size={15} />
                <select
                  disabled={busy}
                  aria-label="Inference engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as Engine)}
                >
                  <option value="Browser">Browser Mode</option>
                  <option value="Flask">Flask Mode</option>
                </select>
              </>
            )}
          </label>
          <ThemeToggle />
          <Menu />
        </div>
      </header>
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <Suspense fallback={<p role="status">Loading visualization…</p>}>
            <Routes location={location}>
              <Route
                path="/"
                element={<Home {...{ busy, setBusy, engine }} />}
              />
              <Route
                path="/classify"
                element={<Classifier {...{ busy, setBusy, engine }} />}
              />
              <Route path="/models" element={<Comparison />} />
              <Route path="/dataset" element={<Dataset />} />
              <Route path="/about" element={<About />} />
              <Route
                path="*"
                element={<Link to="/">Return to dashboard</Link>}
              />
            </Routes>
          </Suspense>
        </motion.main>
      </AnimatePresence>
      <footer>
        <span>
          <span className={"led " + ready} />
          {engine === "Browser" ? "TensorFlow.js" : "Flask"} · {ready}
        </span>
        <span>GeoVision &nbsp; / &nbsp; EuroSAT RGB</span>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </MotionConfig>,
);
