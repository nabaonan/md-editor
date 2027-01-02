import { Picker, signal, Storage } from "nsh";
import { FileDialog, isAvailable } from "nsh/desktop";
import { Application } from "nsh/desktop";
import { createRichEditor, StarterKit, TableKit, type RichEditorSession } from "nsh/base";
import { readFile, writeFile } from "fs/promises";
import { loadMermaid } from "./Mermaid";

const AUTOSAVE_KEY = "markdown:autosave";
const FILTERS = [{ name: "Markdown", extensions: ["md", "markdown"] }];

const WELCOME = `# Markdown

用 **Markdown** 语法写作，所见即所得。图表用 mermaid 渲染。

## 代码

\`\`\`ts
const greeting = "hello";
console.log(greeting);
\`\`\`

## Mermaid

\`\`\`mermaid
graph TD
  A[开始] --> B{是否 Markdown}
  B -->|是| C[富文本编辑]
  B -->|否| D[纯文本]
  C --> E[实时预览]
\`\`\`

> [!TIP]
> 在右上角菜单（桌面端在菜单栏的「视图」）切换纯文本、纯源码与预览模式；「文件」菜单打开和保存本地文件，手机端的内容保存在应用内。
`;

export const desktop = isAvailable;

/** The document as Markdown: the editor's source and what the preview renders. */
export const markdown = signal(WELCOME);
/** The file it came from (desktops); `null` for a new document. */
export const sourcePath = signal<string | null>(null);
/** The document has edits the file does not. */
export const dirty = signal(false);
/** The editor session exists and the UI may render. */
export const ready = signal(false);
/** A short message for the status bar (`null` once it is stale). */
export const status = signal<string | null>(null);

export const session: { current: RichEditorSession | null } = { current: null };

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function announce(text: string) {
  status.set(text);
  setTimeout(() => status.set(null), 4000);
}

export function fileName(): string {
  const path = sourcePath();
  return path ? path.split("/").pop()! : "未命名.md";
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function saveToStorage(text: string) {
  Storage.setItem(AUTOSAVE_KEY, text).catch(() => {});
}

/** Queues the document to be kept in the app's storage, so a restart keeps it. */
export function autosave(text: string) {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => saveToStorage(text), 500);
}

function apply(text: string, path: string | null) {
  session.current?.setContent(text, "markdown");
  markdown.set(text);
  sourcePath.set(path);
  dirty.set(false);
  saveToStorage(text);
}

/** Brings the rich editor in line with Markdown edited elsewhere (source mode). */
export function syncSession() {
  if (session.current && session.current.getMarkdown() !== markdown()) {
    session.current.setContent(markdown(), "markdown");
  }
}

export async function start() {
  try {
    const saved = await Storage.getItem(AUTOSAVE_KEY);
    if (saved) markdown.set(saved);
  } catch {
    // No storage yet: the welcome document stands.
  }
  session.current = createRichEditor({
    content: markdown(),
    format: "markdown",
    extensions: [StarterKit.configure({ image: { inline: true } }), TableKit],
  });
  await loadMermaid();
  ready.set(true);

  if (desktop) {
    Application.on("openFiles", ({ paths }) => {
      if (paths.length > 0) void openPath(paths[0]);
    });
  }
}

async function openPath(path: string) {
  try {
    const text = await readFile(path, "utf8");
    apply(text, path);
  } catch (e) {
    announce(`打开失败：${message(e)}`);
  }
}

export async function open() {
  try {
    if (desktop) {
      const path = await FileDialog.openFile({ filters: FILTERS });
      if (path) await openPath(path);
      return;
    }
    const [picked] = await Picker.pickFiles({ filters: FILTERS });
    if (!picked?.file) return;
    apply(await picked.file.text(), null);
  } catch (e) {
    announce(`打开失败：${message(e)}`);
  }
}

export async function save(choosePath = false) {
  const text = markdown();
  try {
    if (!desktop) {
      await Storage.setItem(AUTOSAVE_KEY, text);
      dirty.set(false);
      announce("已保存到应用内");
      return;
    }
    let path = choosePath ? null : sourcePath();
    if (!path) {
      path = await FileDialog.saveFile({ fileName: fileName(), filters: FILTERS });
      if (!path) return;
    }
    await writeFile(path, text);
    sourcePath.set(path);
    dirty.set(false);
    announce("已保存");
  } catch (e) {
    announce(`保存失败：${message(e)}`);
  }
}
