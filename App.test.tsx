import { expect, open, test } from "nsh/test";
import { lineAtY, previewY } from "./src/sync";
import { blockImages } from "./src/Preview";

function hasWebView(nodes: any[]): boolean {
  return nodes.some((n) => n.type === "webView" || hasWebView(n.children ?? []));
}

const LONG = Array.from({ length: 120 }, (_, i) => `段落 ${String(i + 1).padStart(3, "0")}`).join("\n\n");

test("phone: a compact header, and the preview renders Markdown and mermaid", async () => {
  const app = await open("./App.tsx", { width: 390, height: 844, platform: "ios" });
  await app.wait(400);
  const texts = app.texts();
  expect(texts).toContain("未命名.md");
  expect(texts).toContain("⋯");
  expect(texts).not.toContain("打开");
  expect(texts).not.toContain("预览");
  await app.keyboard.press("mod+4");
  await app.wait(600);
  const shown = app.texts();
  expect(shown).toContain("Mermaid");
  expect(shown.some((t) => t.includes("graph TD"))).toBe(false);
  expect(hasWebView(app.layoutTree())).toBe(true);
});

test("desktop: shortcuts switch rich, source, split and preview modes", async () => {
  const app = await open("./App.tsx", { width: 1100, height: 760, platform: "macos" });
  await app.wait(400);
  expect(app.shows("id:preview")).toBe(false);
  expect(app.shows("id:source-editor")).toBe(false);
  await app.keyboard.press("mod+2");
  await app.wait(200);
  expect(app.shows("id:source-editor")).toBe(true);
  expect(app.shows("id:preview")).toBe(false);
  await app.keyboard.press("mod+3");
  await app.wait(600);
  expect(app.shows("id:source-editor")).toBe(true);
  expect(app.shows("id:preview")).toBe(true);
  expect(app.texts("id:preview").some((t) => t.includes("✓"))).toBe(true);
  expect(hasWebView(app.layoutTree())).toBe(true);
  await app.keyboard.press("mod+4");
  await app.wait(200);
  expect(app.shows("id:source-editor")).toBe(false);
  expect(app.shows("id:preview")).toBe(true);
  await app.keyboard.press("mod+1");
  await app.wait(200);
  expect(app.shows("id:preview")).toBe(false);
});

test("split: the preview follows the caret through the source", async () => {
  const app = await open("./App.tsx", {
    width: 1100,
    height: 760,
    platform: "macos",
    storage: { "markdown:autosave": LONG },
  });
  await app.wait(400);
  await app.keyboard.press("mod+3");
  await app.wait(600);
  const top = app.layout("id:preview-text")!.y;
  await app.type("id:source-editor", "x");
  for (let i = 0; i < 80; i++) await app.keyboard.press("down");
  await app.wait(300);
  const down = app.layout("id:preview-text")!.y;
  expect(down).toBeLessThan(top - 300);
  for (let i = 0; i < 80; i++) await app.keyboard.press("up");
  await app.wait(300);
  const back = app.layout("id:preview-text")!.y;
  expect(Math.abs(back - top)).toBeLessThan(5);
});

test("web: the header menu control switches modes", async () => {
  const app = await open("./App.tsx", { width: 1100, height: 760, platform: "web" });
  await app.wait(400);
  expect(app.shows("id:preview")).toBe(false);
  await app.press("id:menu-trigger");
  await app.wait(200);
  await app.press("text:源码模式");
  await app.wait(200);
  expect(app.shows("id:source-editor")).toBe(true);
  expect(app.shows("id:preview")).toBe(false);
  await app.keyboard.press("mod+3");
  await app.wait(200);
  expect(app.shows("id:preview")).toBe(true);
});

test("previewY maps the first and last line onto the scroll range", () => {
  expect(previewY(0, 10, 100)).toBe(0);
  expect(previewY(9, 10, 100)).toBe(100);
  expect(previewY(5, 10, 100)).toBe(56);
  expect(previewY(3, 1, 100)).toBe(0);
  expect(previewY(30, 10, 100)).toBe(100);
});

test("lineAtY reads previewY backwards", () => {
  expect(lineAtY(0, 10, 100)).toBe(0);
  expect(lineAtY(100, 10, 100)).toBe(9);
  expect(lineAtY(56, 10, 100)).toBe(5);
  expect(lineAtY(0, 10, 0)).toBe(0);
  expect(lineAtY(500, 10, 100)).toBe(9);
});

test("blockImages gives an image glued to text its own paragraph", () => {
  const md = "说明\n![图](https://e.test/a.png,1)\n\n正文";
  expect(blockImages(md).split("\n")).toEqual(["说明", "", "![图](https://e.test/a.png,1)", "", "", "正文"]);
  // Text that merely mentions an image stays put.
  expect(blockImages("看 ![图](a.png) 这张")).toBe("看 ![图](a.png) 这张");
});

test("rich: a GFM pipe table becomes a real table and stays pipes in the markdown", async () => {
  const table = "# 表格\n\n| 名称 | 型号 |\n| --- | --- |\n| cpu | i5 6200u |\n";
  const app = await open("./App.tsx", {
    width: 1100,
    height: 760,
    platform: "macos",
    storage: { "markdown:autosave": table },
  });
  await app.wait(400);
  await app.keyboard.press("mod+1");
  await app.wait(600);
  // 有 TableKit 时竖线和分隔行是表格结构，不再作为正文文本出现。
  expect(app.texts().some((t) => t.includes("| --- |"))).toBe(false);
  expect(app.texts().some((t) => t.includes("cpu"))).toBe(true);
  expect(app.texts().some((t) => t.includes("i5 6200u"))).toBe(true);
  await app.keyboard.press("mod+2");
  await app.wait(300);
  expect(app.texts("id:source-editor").join("\n")).toContain("| 名称 | 型号 |");
});
