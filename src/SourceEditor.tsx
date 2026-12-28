import { Editor, type EditorClasses } from "nsh/base";
import { lineAtY, settling, showLineInPreview, sourceView } from "./sync";

const classes: EditorClasses = { content: "px-4 py-3" };

/**
 * The raw Markdown in nsh/base's code editor. In split mode the editor and the preview follow each
 * other: a caret move or a scroll here moves the preview, and the preview brings its line back.
 */
export function SourceEditor(props: {
  value: string;
  lines: number;
  onChange: (value: string) => void;
  onCaretLine: (line: number) => void;
  onContextMenu: (at: { x: number; y: number }) => void;
}) {
  return (
    <Editor
      testID="source-editor"
      accessibilityLabel="Markdown 源码"
      class="flex-1"
      value={props.value}
      language="markdown"
      softWrap
      scrollBeyondLastLine={false}
      placeholder="输入 Markdown 源码…"
      classes={classes}
      ref={(node) => {
        sourceView.editor = node;
      }}
      onChange={(e) => props.onChange(e.value)}
      onScroll={(e) => {
        // The preview scrolled this pane, or the app did: not the reader.
        if (settling()) return;
        const maxY = Math.max(0, e.contentSize.height - e.size.height);
        sourceView.maxY = maxY;
        showLineInPreview(lineAtY(e.offset.y, props.lines, maxY), props.lines);
      }}
      onContextMenu={(e) => props.onContextMenu({ x: e.x, y: e.y })}
      onSelectionChange={(e) => {
        const primary = e.selections[e.selections.length - 1];
        if (primary) props.onCaretLine(primary.head.line);
      }}
    />
  );
}
