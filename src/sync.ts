import type { ScrollRef } from "nsh";
import type { EditorRef } from "nsh/base";

/** Where the preview is scrolled, and which source line it follows in split mode. */
export const previewView: { scroll: ScrollRef | undefined; maxY: number; line: number; lines: number } = {
  scroll: undefined,
  maxY: 0,
  line: 0,
  lines: 1,
};

/** The source editor, to bring the line the preview shows into view. */
export const sourceView: { editor: EditorRef | undefined; maxY: number } = {
  editor: undefined,
  maxY: 0,
};

/**
 * The scroll one pane makes for the other comes back as its own event: for a moment after a move,
 * the panes ignore scrolled events, or two panes following each other would ping-pong.
 */
let settlingUntil = 0;

/** Whether the panes are still settling from a move the app made. */
export function settling(): boolean {
  return Date.now() < settlingUntil;
}

function settle() {
  settlingUntil = Date.now() + 150;
}

/**
 * Where the preview scrolls to for a caret on `line` (0-based) of `lines` lines, over a preview
 * whose scroll range is 0 to `maxY`. Proportional: the first line is the top, the last the bottom.
 */
export function previewY(line: number, lines: number, maxY: number): number {
  if (lines <= 1 || maxY <= 0) return 0;
  const fraction = Math.min(1, Math.max(0, line / (lines - 1)));
  return Math.round(fraction * maxY);
}

/** The line a pane scrolled to `y` of its `maxY` range shows: `previewY` read backwards. */
export function lineAtY(y: number, lines: number, maxY: number): number {
  if (lines <= 1 || maxY <= 0) return 0;
  const fraction = Math.min(1, Math.max(0, y / maxY));
  return Math.round(fraction * (lines - 1));
}

/** Moves the preview to a source line: the caret's, or the line the source is scrolled to. */
export function showLineInPreview(line: number, lines: number) {
  previewView.line = line;
  previewView.lines = lines;
  settle();
  previewView.scroll?.scrollTo({ y: previewY(line, lines, previewView.maxY), animated: false });
}

/** Moves the source editor so its top shows `line`. */
export function showLineInSource(line: number) {
  settle();
  sourceView.editor?.revealLineAtTop(line);
}

/** Remembers the source caret (`line` of `lines`) and moves the preview to it when it is shown. */
export function followPreview(line: number, lines: number) {
  showLineInPreview(line, lines);
}
