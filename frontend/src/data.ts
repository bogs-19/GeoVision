import data from "./experiment.json";
export { data };
export const models = data.models;
export type Model = keyof typeof models;
export const keys = Object.keys(models) as Model[];
export type Label = keyof typeof data.counts.train;
export const labels = data.class_names as Label[];
export const image = (label: Label) =>
  new URL(`../../samples/${label}.png`, import.meta.url).href;
export const readable = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2");
export const descriptions: Record<Label, string> = {
  AnnualCrop:
    "Fields planted and harvested within a year, often in a patchwork of colors.",
  Forest: "Continuous tree canopy with dense, textured green cover.",
  HerbaceousVegetation: "Grass and other low-growing, non-woody vegetation.",
  Highway:
    "Major roads and interchanges cutting through the surrounding terrain.",
  Industrial: "Large buildings, storage yards and industrial infrastructure.",
  Pasture: "Grassland managed for grazing or animal feed.",
  PermanentCrop:
    "Long-lived crops such as orchards and vineyards, often in regular rows.",
  Residential: "Homes and neighborhood streets interspersed with vegetation.",
  River: "A linear or meandering waterway with visible banks.",
  SeaLake: "Broad areas of open water such as seas and lakes.",
};
export const count = (label: Label) =>
  Object.values(data.counts).reduce((n, s) => n + s[label], 0);
export const total = labels.reduce((n, l) => n + count(l), 0);
export const pct = (v: number) => (100 * v).toFixed(2) + "%";
export const fmt = (n: number) => n.toLocaleString("en-US");
export type Engine = "Browser" | "Flask";
export const api = import.meta.env.VITE_API_URL || "";
export const flaskEnabled = Boolean(api || import.meta.env.DEV);
export type Result = {
  model: Model;
  probabilities: Record<Label, number>;
  inference_ms: number;
};

export async function classify(
  file: File,
  model: Model,
  engine: Engine,
): Promise<Result> {
  if (engine === "Browser")
    return (await import("./predict")).predict(file, model);
  const body = new FormData();
  body.append("model", model);
  body.append("image", file);
  const response = await fetch(api + "/api/predict", {
    method: "POST",
    body,
    signal: AbortSignal.timeout(90000),
  });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value?.probabilities)
    throw new Error(
      value?.error ||
        "Flask is unavailable. Switch to browser inference or start the API.",
    );
  return value;
}
