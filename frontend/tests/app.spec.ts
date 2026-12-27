import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const sample = (name: string) => resolve("../samples", name + ".png");
const metrics = JSON.parse(readFileSync("../artifacts/metrics.json", "utf8"));
const names: string[] = JSON.parse(
  readFileSync("../artifacts/class_names.json", "utf8"),
);
test("browser scores agree with Flask in artifact class order", async ({
  page,
  request,
}) => {
  test.skip(
    !!process.env.TEST_URL,
    "Requires the development module and Flask",
  );
  await page.goto("/classify");
  let worst = 0;
  for (const name of ["Forest", "Residential", "River"]) {
    const bytes = readFileSync(sample(name));
    for (const model of ["custom_cnn", "mobilenetv2"]) {
      const res = await request.post("/api/predict", {
        multipart: {
          model,
          image: { name: name + ".png", mimeType: "image/png", buffer: bytes },
        },
      });
      expect(res.ok()).toBeTruthy();
      const reference = await res.json();
      const scores = await page.evaluate(
        async ({ model, encoded }) => {
          const { predict } = await import("/src/predict.ts");
          const file = new File(
            [Uint8Array.from(atob(encoded), (s) => s.charCodeAt(0))],
            "sample.png",
            { type: "image/png" },
          );
          return (await predict(file, model)).probabilities;
        },
        { model, encoded: bytes.toString("base64") },
      );
      expect(Object.keys(scores)).toEqual(names);
      expect(names.reduce((a, b) => (scores[a] > scores[b] ? a : b))).toBe(
        reference.predicted_class,
      );
      const delta = Math.max(
        ...names.map((l) => Math.abs(scores[l] - reference.probabilities[l])),
      );
      console.log(name, model, delta);
      worst = Math.max(worst, delta);
    }
  }
  expect(worst).toBeLessThan(0.001);
});
test("navigation, charts, samples, comparison, reset, uploads and runtime selection", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText((metrics.mobilenetv2.accuracy * 100).toFixed(2) + "%"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Macro F1" }).click();
  await expect(page.getByText("61.19%")).toBeVisible();
  await page.getByRole("link", { name: "Models", exact: true }).click();
  await expect(page.getByText("0.1981")).toBeVisible();
  await page.getByRole("button", { name: "Custom CNN" }).click();
  await expect(page.locator(".matrix")).toHaveAttribute("src", /custom_cnn/);
  await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByText("Limitations")).toBeVisible();
  await page.getByRole("link", { name: "Dataset", exact: true }).click();
  await page.locator("#Forest a").click();
  await expect(page.locator(".file")).toHaveText("Forest.png");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Classify image" }).click();
  await expect(page.locator(".result")).toHaveCount(2);
  await page.getByText("All probabilities").first().click();
  await expect(page.locator(".result").first().locator(".score")).toHaveCount(
    10,
  );
  await page.getByText("Reset", { exact: true }).click();
  await page.getByRole("checkbox").uncheck();
  await page.locator("input[type=file]").setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(sample("River"));
  await page.getByRole("button", { name: "Custom CNN" }).click();
  if (!process.env.TEST_URL)
    await page.getByLabel("Inference engine").selectOption("Flask");
  await page.getByRole("button", { name: "Classify image" }).click();
  await expect(page.locator(".result")).toContainText("Custom CNN");
});
test("responsive pages and quick classification", async ({ page }) => {
  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    for (const route of ["/", "/models", "/dataset", "/about", "/classify"]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(sample("Residential"));
  await page.getByRole("button", { name: "Classify image" }).click();
  await expect(page.locator(".result")).toContainText("MobileNetV2");
});

test("globe rotation controls, drag and drop, and reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  const pause = page.getByRole("button", { name: "Pause rotation" });
  await expect(page.locator(".planet canvas")).toBeVisible();
  await pause.click();
  await page.getByRole("button", { name: "Resume rotation" }).click();
  await expect(pause).toBeVisible();
  const transfer = await page.evaluateHandle(
    (encoded) => {
      const dt = new DataTransfer();
      dt.items.add(
        new File(
          [Uint8Array.from(atob(encoded), (s) => s.charCodeAt(0))],
          "River.png",
          { type: "image/png" },
        ),
      );
      return dt;
    },
    readFileSync(sample("River")).toString("base64"),
  );
  await page.locator(".drop").dispatchEvent("drop", { dataTransfer: transfer });
  await expect(page.locator(".file")).toHaveText("River.png");
  await transfer.dispose();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Resume rotation" }),
  ).toBeVisible();
});

test("responsive menu supports keyboard, backdrop and route changes", async ({
  page,
}) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open navigation" });
  const dialog = page.getByRole("dialog", { name: "Site navigation" });
  for (const width of [1440, 1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    await expect(page.locator(".desktop-nav")).toHaveCount(1);
    await expect(page.locator(".desktop-nav")).toBeVisible({
      visible: width > 1024,
    });
    await expect(
      page.getByText("Browser Mode", { exact: true }).first(),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link")).toHaveCount(5);
    await expect(dialog.locator('[aria-current="page"]')).toHaveText(
      "Dashboard",
    );
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("link", { name: "Dashboard" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await page.mouse.click(10, 620);
    await expect(dialog).toBeHidden();
    await toggle.click();
    await dialog.getByRole("link", { name: "Classify" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("h1")).toHaveText("Classify an image");
    await toggle.click();
    await expect(dialog.locator('[aria-current="page"]')).toHaveText(
      "Classify",
    );
    await dialog.getByRole("button", { name: "Close navigation" }).click();
    await expect(dialog).toBeHidden();
    await page.locator(".brand").click();
    await expect(page.locator(".hero")).toBeVisible();
  }
});

test("pointer lighting, glass refraction, pause during inference and motion preferences", async ({
  page,
}) => {
  const failedChecks: string[] = [];
  page.on("requestfailed", (request) => {
    if (request.method() === "HEAD" && request.url().endsWith("/weights.bin"))
      failedChecks.push(request.url());
  });
  await page.goto("/classify");
  await expect(page.locator("footer")).toContainText("TensorFlow.js · Ready");
  expect(failedChecks).toEqual([]);
  const button = page.locator(".action");
  await expect(button.locator("feDisplacementMap")).toHaveCount(1);
  await button.hover({ position: { x: 30, y: 21 } });
  const highlight = () =>
    button.evaluate((el) => el.style.getPropertyValue("--mx"));
  const left = await highlight();
  await button.hover({ position: { x: 200, y: 23 } });
  expect(await highlight()).not.toBe(left);
  await expect
    .poll(() => button.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe("none");
  const card = page.locator(".samples");
  await card.hover({ position: { x: 22, y: 31 } });
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el).transform))
    .toContain("matrix3d");
  await page.locator("input[type=file]").setInputFiles(sample("River"));
  await expect(page.locator(".file")).toBeVisible();
  const beamsPaused = () =>
    page
      .locator(".beams")
      .evaluate((el) => (el as SVGSVGElement).animationsPaused());
  let downloads = 0;
  let release: () => void;
  const waitForTest = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/models/mobilenetv2/weights.bin", async (route) => {
    if (route.request().method() === "GET") {
      downloads++;
      await waitForTest;
    }
    await route.continue();
  });
  await button.click();
  await expect(button).toBeDisabled();
  await expect.poll(beamsPaused).toBe(true);
  const toggle = page.locator(".theme-toggle");
  await expect.poll(() => downloads).toBe(1);
  await toggle.click();
  await expect(button).toBeDisabled();
  await expect(page.locator(".file")).toHaveText("River.png");
  release!();
  await expect(page.locator(".result")).toHaveCount(1);
  await expect.poll(beamsPaused).toBe(false);
  const result = page.locator(".confidence");
  const badge = await result.elementHandle();
  const prediction = await result.innerText();
  await toggle.click();
  expect(await badge.evaluate((el) => el.isConnected)).toBe(true);
  expect(await result.innerText()).toBe(prediction);
  expect(downloads).toBe(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect.poll(beamsPaused).toBe(true);
  await button.hover();
  await expect(button).toHaveCSS("transform", "none");
});

test("theme follows system until manually set, persists and leaves the globe mounted", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "dark");
  const globe = await page.locator(".planet canvas").elementHandle();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
  const toggle = page.getByRole("button", { name: "Switch to Volcanic Night" });
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Switch to Light Mode" }),
  ).toBeFocused();
  expect(await globe.evaluate((el) => el.isConnected)).toBe(true);
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#161719",
  );
  await page.goto("/models");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.locator(".recharts-surface").first().hover();
  await expect(page.locator(".chart-tip")).toContainText("Validation");
  await page.locator(".theme-toggle").click();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("Volcanic Night supports small screens and desktop on every route", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const width of [320, 390, 820, 1025, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    for (const route of ["/", "/classify", "/dataset", "/about", "/models"]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".theme-toggle")).toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        route + " " + width,
      ).toBeLessThanOrEqual(width);
      await expect(page.locator("html")).toHaveCSS(
        "background-color",
        "rgb(22, 23, 25)",
      );
    }
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(
      page.getByRole("dialog").getByRole("link", { name: "Models" }),
    ).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});
