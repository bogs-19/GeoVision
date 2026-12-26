import { validateImage } from "./validate";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  ImagePlus,
  LoaderCircle,
  RotateCcw,
  ScanLine,
  Timer,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  image,
  labels,
  descriptions,
  classify,
  keys,
  models,
  pct,
  readable,
  type Engine,
  type Label,
  type Model,
  type Result,
} from "./data";
import { Lens } from "./Optics";
import { reflect, Indicator, Button, Heading, Panel, Meter, Title } from "./ui";

function Output({ result }: { result: Result }) {
  const [expanded, setExpanded] = useState(false);
  const scores = result.probabilities;
  const ranked = [...labels].sort((a, b) => scores[b] - scores[a]);
  const best = ranked[0];
  return (
    <Panel className="result">
      <div className="spread">
        <strong>{models[result.model].model_name}</strong>
        <small>
          <Timer size={15} />
          {result.inference_ms.toFixed(1)} ms
        </small>
      </div>
      <div className="spread prediction">
        <h2>{readable(best)}</h2>
        <div className="glass optic confidence" onPointerMove={reflect}>
          <Lens corner={22} />
          <strong>{pct(scores[best])}</strong>
          <small>Confidence</small>
        </div>
      </div>
      <p>{descriptions[best]}</p>
      <h3>{expanded ? "Class probabilities" : "Top 3 predictions"}</h3>
      {ranked.slice(0, expanded ? 10 : 3).map((l, i) => (
        <div className="score" key={l}>
          <div className="spread">
            <span>{readable(l)}</span>
            {pct(scores[l])}
          </div>
          <Meter value={scores[l]} dark={i > 0} />
        </div>
      ))}
      <button className="text-btn" onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show top 3" : "All probabilities"}{" "}
        {expanded ? <ChevronUp /> : <ChevronDown />}
      </button>
    </Panel>
  );
}

export function Classifier({
  engine,
  busy,
  setBusy,
  home = false,
}: {
  engine: Engine;
  busy: boolean;
  setBusy: (b: boolean) => void;
  home?: boolean;
}) {
  const navigate = useNavigate();
  const state = useLocation().state as {
    file?: File;
    label?: Label;
    model?: Model;
  } | null;
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState("");
  const [model, setModel] = useState<Model>(state?.model || "mobilenetv2");
  const [compare, setCompare] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [checking, setChecking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const version = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (results.length)
      resultRef.current?.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [results]);
  function reset() {
    version.current++;
    setError("");
    setFile(undefined);
    setResults([]);
    setChecking(false);
  }
  async function choose(f?: File) {
    if (!f || busy) return;
    reset();
    if (
      !["image/png", "image/jpeg"].includes(f.type) ||
      f.size > 10 * 1024 * 1024 ||
      !f.size
    ) {
      setError("Choose a JPG or PNG up to 10 MB.");
      return;
    }
    const ticket = version.current;
    setChecking(true);
    try {
      await validateImage(f);
      const img = await createImageBitmap(f);
      const size = img.width * img.height;
      img.close();
      if (ticket === version.current) {
        if (size > 16e6) setError("Choose an image up to 16 megapixels.");
        else setFile(f);
      }
    } catch (e) {
      if (ticket === version.current)
        setError(
          e instanceof Error ? e.message : "This image could not be decoded.",
        );
    } finally {
      if (ticket === version.current) setChecking(false);
    }
  }
  async function sample(l: Label) {
    reset();
    const ticket = version.current;
    try {
      const blob = await (await fetch(image(l))).blob();
      if (!blob.type.startsWith("image/")) throw Error();
      if (ticket === version.current)
        await choose(new File([blob], l + ".png", { type: "image/png" }));
    } catch {
      setError("Sample unavailable. Try another tile.");
    }
  }
  useEffect(() => {
    if (!home) {
      if (state?.file) void choose(state.file);
      else if (state?.label) void sample(state.label);
    }
  }, [state]);
  useEffect(() => {
    setResults([]);
    setError("");
  }, [engine]);
  useEffect(() => {
    const src = file ? URL.createObjectURL(file) : "";
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  async function run() {
    if (!file) {
      input.current?.click();
      return;
    }
    setBusy(true);
    setResults([]);
    setError("");
    try {
      const outputs = [];
      for (const key of compare ? keys : [model])
        outputs.push(await classify(file, key, engine));
      setResults(outputs);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Prediction failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const uploader = (
    <Panel className="upload">
      <div className="spread">
        <Heading icon={ScanLine}>
          {home ? "Quick classify" : "Image input"}
        </Heading>
        {file ? (
          <button
            disabled={busy}
            className="round glass optic"
            onPointerMove={reflect}
            aria-label="Reset image"
            onClick={reset}
          >
            <Lens />
            <X size={17} />
          </button>
        ) : home ? (
          <button
            className="round glass optic"
            onPointerMove={reflect}
            aria-label="Open classification"
            onClick={() => navigate("/classify", { state: { model } })}
          >
            <Lens />
            <ArrowRight size={18} style={{ transform: "rotate(-45deg)" }} />
          </button>
        ) : null}
      </div>
      <input
        hidden
        ref={input}
        type="file"
        aria-label="Satellite image"
        accept="image/png,image/jpeg"
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        disabled={busy}
        onPointerMove={reflect}
        className={"drop " + (drag ? "drag " : "") + (file ? "filled" : "")}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void choose(e.dataTransfer.files[0]);
        }}
      >
        {file ? (
          <>
            <img src={url} alt="Input preview" />
            <span className="glass file">
              <Lens />
              <ImagePlus size={16} />
              {file.name}
            </span>
            {busy && <span className="scan" />}
          </>
        ) : (
          <>
            <span className="upload-icon glass optic">
              <Lens />
              <CloudUpload size={32} strokeWidth={1.65} />
            </span>
            <strong>
              {checking ? (
                "Checking image…"
              ) : (
                <>
                  Drop image or <u>browse</u>
                </>
              )}
            </strong>
            <small>JPG or PNG · Up to 10 MB</small>
          </>
        )}
      </button>
      {error && <p role="alert">{error}</p>}
      <div className="seg" onPointerMove={reflect} aria-label="Model selection">
        {[...keys].reverse().map((k) => (
          <button
            key={k}
            onPointerMove={reflect}
            disabled={busy || compare}
            aria-pressed={compare || k === model}
            onClick={() => {
              setModel(k);
              setResults([]);
            }}
          >
            {(compare || model === k) && (
              <Indicator group={compare ? k : "inference"} />
            )}
            {(compare || model === k) && <Check size={15} />}
            {models[k].model_name}
          </button>
        ))}
      </div>
      {!home && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={compare}
            disabled={busy}
            onChange={(e) => {
              setCompare(e.target.checked);
              setResults([]);
            }}
          />
          Compare both models
        </label>
      )}
      <Button disabled={busy || checking} onClick={run}>
        {busy ? (
          <>
            <LoaderCircle className="spin" />
            Classifying…
          </>
        ) : (
          <>
            Classify image <ArrowRight size={19} />
          </>
        )}
      </Button>
    </Panel>
  );
  const output = results.length > 0 && (
    <motion.div
      ref={resultRef}
      role="status"
      className={compare ? "outputs compare" : "outputs"}
      initial={{ opacity: 0, y: 14 }}
      transition={{ type: "spring", stiffness: 285, damping: 28 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {results.map((r) => (
        <Output key={r.model} result={r} />
      ))}
      <div className="spread note">
        <span>
          Confidence applies to this image. Test accuracy measures performance
          across the held-out set.
        </span>
        <button className="text-btn" onClick={reset}>
          <RotateCcw size={16} />
          Reset
        </button>
      </div>
    </motion.div>
  );
  if (home)
    return (
      <>
        {uploader}
        {output}
      </>
    );
  return (
    <>
      <Title title="Classify an image">
        Choose a satellite tile and run{" "}
        {engine === "Browser"
          ? "on-device inference with TensorFlow.js"
          : "inference on the configured Flask server"}
        .
      </Title>
      <div
        className={
          compare && results.length ? "class-layout comparing" : "class-layout"
        }
      >
        {uploader}
        {output || (
          <Panel className="samples">
            <Heading icon={ImagePlus}>Try a sample</Heading>
            <p>Choose a tile from the EuroSAT sample figure.</p>
            <div className="tiles">
              {labels.map((l) => (
                <button key={l} disabled={busy} onClick={() => sample(l)}>
                  <img src={image(l)} alt="" />
                  {readable(l)}
                </button>
              ))}
            </div>
            <p>
              Use a single overhead scene. Each model resizes the RGB image to
              96 × 96 pixels and always selects one of ten classes.
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
