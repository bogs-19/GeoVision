import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "motion/react";
import { ChartNoAxesColumn, Grid3X3, Table2, TrendingUp } from "lucide-react";
import { models, keys, type Model, pct, fmt, labels, readable } from "./data";
import { Lens } from "./Optics";
import { reflect, Indicator, Heading, Panel, Title } from "./ui";
const charts = import.meta.glob("../../artifacts/confusion_matrix_*.png", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;
export default function Comparison() {
  const [key, setKey] = useState<Model>("mobilenetv2");
  const [loss, setLoss] = useState(false);
  const reduced = useReducedMotion();
  const model = models[key];
  const matrix = charts["../../artifacts/confusion_matrix_" + key + ".png"];
  return (
    <>
      <Title title="Model comparison">
        Test results from 4,050 held-out EuroSAT RGB images. Select a model to
        inspect its training and errors.
      </Title>
      <Panel className="stats">
        <Heading icon={ChartNoAxesColumn}>Experiment results</Heading>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                {keys.map((k) => (
                  <th key={k}>{models[k].model_name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  "accuracy",
                  "precision",
                  "recall",
                  "f1_score",
                  "test_loss",
                  "training_time_minutes",
                  "total_parameters",
                  "model_size_mb",
                ] as const
              ).map((field, i) => (
                <tr key={field}>
                  <td>
                    {
                      [
                        "Accuracy",
                        "Macro precision",
                        "Macro recall",
                        "Macro F1",
                        "Test loss",
                        "Training time",
                        "Parameters",
                        "Model size",
                      ][i]
                    }
                  </td>
                  {keys.map((k) => {
                    const n = models[k].summary[field];
                    return (
                      <td key={k}>
                        {i < 4
                          ? pct(n)
                          : i === 4
                            ? n.toFixed(4)
                            : i === 5
                              ? n.toFixed(2) + " min"
                              : i === 6
                                ? fmt(n)
                                : n.toFixed(2) + " MB"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="seg model-switch" onPointerMove={reflect}>
        {keys.map((k) => (
          <button key={k} aria-pressed={k === key} onClick={() => setKey(k)}>
            {key === k && <Indicator group="report" />}
            {models[k].model_name}
          </button>
        ))}
      </div>
      <div className="about">
        <Panel>
          <Heading icon={TrendingUp}>Training curves</Heading>
          <div className="switch" onPointerMove={reflect}>
            {["Accuracy", "Loss"].map((t, i) => (
              <button
                key={t}
                aria-pressed={loss === !!i}
                onClick={() => setLoss(!!i)}
              >
                {loss === !!i && <Indicator group="curve" />}
                {t}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={265}>
            <LineChart
              data={model.history.map((v) => ({ ...v, epoch: v.epoch + 1 }))}
              margin={{ left: -18, right: 15, top: 15 }}
            >
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis stroke="var(--muted)" dataKey="epoch" tickLine={false} />
              <YAxis
                stroke="var(--muted)"
                tickLine={false}
                domain={loss ? [0, "auto"] : [0, 1]}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted)" }}
                content={({ active, label, payload }) =>
                  active && payload?.length ? (
                    <div className="glass optic chart-tip">
                      <Lens corner={17} />
                      <b>Epoch {label}</b>
                      {payload.map((point) => (
                        <div className="spread" key={point.name}>
                          {point.name}
                          <strong>
                            {loss
                              ? Number(point.value).toFixed(4)
                              : pct(Number(point.value))}
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : null
                }
              />
              {["Training", "Validation"].map((label, i) => (
                <Line
                  key={label}
                  name={label}
                  stroke={i ? "var(--validation)" : "var(--ink)"}
                  strokeWidth={3}
                  dataKey={(i ? "val_" : "") + (loss ? "loss" : "accuracy")}
                  animationDuration={340}
                  isAnimationActive={!reduced}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <div className="legend">
            ● Training <span>● Validation</span>
          </div>
        </Panel>
        <Panel>
          <Heading icon={Grid3X3}>Confusion matrix</Heading>
          <a href={matrix} target="_blank" rel="noreferrer">
            <img
              className="matrix"
              src={matrix}
              alt={
                model.model_name + " confusion matrix. Open full resolution."
              }
            />
          </a>
        </Panel>
      </div>
      <Panel className="stats report">
        <Heading icon={Table2}>Classification report</Heading>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {["Class", "Precision", "Recall", "F1", "Support"].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((l) => {
                const row = model.report[l];
                return (
                  <tr key={l}>
                    <td>{readable(l)}</td>
                    <td>{pct(row.precision)}</td>
                    <td>{pct(row.recall)}</td>
                    <td>{pct(row["f1-score"])}</td>
                    <td>{row.support}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
