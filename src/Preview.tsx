import { effect, Scroll } from "nsh";
import { TextView, type TextViewCustomNode } from "nsh/base";
import { markdown } from "./doc";
import { Mermaid } from "./Mermaid";
import { lineAtY, previewView, settling, showLineInPreview, showLineInSource } from "./sync";

const MERMAID_EXTENSIONS = [{ name: "mermaid", language: "mermaid" }];

/** A line holding nothing but an image. */
const IMAGE_LINE = /^\s*!\[[^\]]*\]\(.*\)\s*$/;

/**
 * Markdown glues `text\n![img](src)` into one paragraph, and a `TextView` draws an image inside a
 * paragraph at three quarters of a line tall. Give an image line its own paragraph so it renders
 * at its natural size, at most as wide as the text, as Typora and every other viewer shows it.
 */
export function blockImages(text: string): string {
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    if (!IMAGE_LINE.test(line)) {
      lines.push(line);
      continue;
    }
    if (lines.length > 0 && lines[lines.length - 1] !== "") lines.push("");
    lines.push(line, "");
  }
  return lines.join("\n");
}

let viewportHeight = 0;
let contentHeight = 0;

function setMaxY() {
  previewView.maxY = Math.max(0, contentHeight - viewportHeight);
}

/** The rendered document: nsh's own Markdown reading, with mermaid fences drawn by mermaid.js. */
export function Preview(props: { follow: boolean; lines: number; onContextMenu: (at: { x: number; y: number }) => void }) {
  previewView.scroll = undefined;
  const follow = () => {
    if (props.follow) showLineInPreview(previewView.line, props.lines);
  };
  // Entering split mode from preview-only: follow the caret the moment the layout is known.
  effect(follow);
  return (
    <Scroll
      testID="preview"
      class="flex-1 bg-background"
      contentClass="px-6 py-5"
      ref={(node) => {
        previewView.scroll = node;
      }}
      onLayout={(e) => {
        viewportHeight = e.bounds.size.height;
        setMaxY();
        follow();
      }}
      onScroll={(e) => {
        viewportHeight = e.size.height;
        contentHeight = e.contentSize.height;
        setMaxY();
        // The source scrolled this pane, or the app did: not the reader.
        if (!props.follow || settling()) return;
        showLineInSource(lineAtY(e.offset.y, props.lines, previewView.maxY));
      }}
    >
      <TextView
        testID="preview-text"
        markdown={blockImages(markdown())}
        options={{ math: false }}
        selectable
        extensions={MERMAID_EXTENSIONS}
        onContextMenu={(e) => props.onContextMenu({ x: e.pagePosition.x, y: e.pagePosition.y })}
        onLayout={(e) => {
          contentHeight = e.bounds.size.height;
          setMaxY();
          follow();
        }}
        renderCustom={(node: TextViewCustomNode) => <Mermaid code={node.text ?? ""} />}
      />
    </Scroll>
  );
}
