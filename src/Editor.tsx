import { RichEditor, type RichEditorClasses } from "nsh/base";
import { autosave, dirty, markdown, session } from "./doc";

/** The document's typography: rich text draws nothing by default, unlike `TextView`. */
const classes: RichEditorClasses = {
  root: "flex-1",
  content: "px-6 py-5 gap-1",
  placeholder: "text-muted-foreground",
  nodes: {
    paragraph: "text-[15px] leading-7 text-foreground",
    "heading[level=1]": "mt-5 mb-1 text-2xl font-bold text-foreground",
    "heading[level=2]": "mt-5 mb-1 text-xl font-semibold text-foreground",
    "heading[level=3]": "mt-4 mb-1 text-lg font-semibold text-foreground",
    "heading[level=4]": "mt-3 mb-1 text-base font-semibold text-foreground",
    "heading[level=5]": "mt-3 mb-1 text-sm font-semibold text-foreground",
    "heading[level=6]": "mt-3 mb-1 text-sm font-semibold text-muted-foreground",
    blockquote: "border-l-2 border-border pl-4 text-muted-foreground",
    bulletList: "pl-5",
    orderedList: "pl-5",
    taskList: "pl-1",
    codeBlock:
      "my-2 rounded-(--radius) border border-border bg-muted px-3 py-2 font-mono text-[13px] leading-6",
    horizontalRule: "my-4 h-px bg-border",
    image: "my-2 rounded-(--radius)",
    table: "my-3 border border-border",
    tableHeader: "border border-border bg-muted px-3 py-1.5 text-left text-[15px] font-semibold leading-7",
    tableCell: "border border-border px-3 py-1.5 text-[15px] leading-7",
    tableRow: "",
  },
  marks: {
    bold: "font-bold",
    italic: "italic",
    strike: "line-through",
    code: "rounded bg-muted px-1 font-mono text-[13px]",
    link: "text-primary underline",
    underline: "underline",
  },
};

/** The Markdown source, edited as rich text through `RichEditor`. */
export function Editor() {
  return (
    <RichEditor
      editor={session.current}
      class="flex-1"
      classes={classes}
      placeholder="开始输入 Markdown…"
      autoCorrect={false}
      onChange={() => {
        const text = session.current?.getMarkdown() ?? "";
        markdown.set(text);
        dirty.set(true);
        autosave(text);
      }}
    />
  );
}
