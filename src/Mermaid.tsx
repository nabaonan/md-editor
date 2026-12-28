import { colorScheme, signal, View, WebView } from "nsh";
import mermaidUrl from "../assets/mermaid.min.js?url";

/** mermaid.min.js source read once at start; `""` when it did not load. */
export const mermaidSource = signal<string | null>(null);

export async function loadMermaid() {
  try {
    const response = await fetch(mermaidUrl);
    if (!response.ok) throw new Error(`${response.status}`);
    mermaidSource.set(await response.text());
  } catch (e) {
    mermaidSource.set("");
    console.warn("mermaid did not load", e);
  }
}

// ponytail: 代码内联进每个 WebView 的 html（约 3.5 MB/图），图和文档都少时没问题；图多时改成一次性 html 里的多图渲染。
const cache = new Map<string, string>();

function buildHtml(code: string, source: string, dark: boolean): string {
  const literal = JSON.stringify(code).replace(/</g, "\\u003c");
  // The source is inlined in a <script>: `</script` and `<!--` would end or escape it early.
  const inline = source.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html,body{margin:0;padding:0;background:transparent;color-scheme:${dark ? "dark" : "light"}}
  #d{padding:6px 10px;display:flex;justify-content:center}
  #p{color:#8a8a8a;font:14px -apple-system,sans-serif;padding:24px;text-align:center}
  #d svg{max-width:100%;height:auto}
  #e{margin:6px 10px;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;color:#e5484d}
</style></head>
<body><div id="p">图表渲染中…</div><div id="d"></div><pre id="e"></pre>
<script>${inline}</script>
<script>
  var code = ${literal};
  var report = function () {
    requestAnimationFrame(function () {
      var svg = document.querySelector("#d svg");
      var r = svg ? svg.getBoundingClientRect() : null;
      var info = {
        h: document.body.scrollHeight,
        svg: !!svg,
        w: r ? Math.round(r.width) : 0,
        sh: r ? Math.round(r.height) : 0,
        err: document.getElementById("e").textContent,
      };
      if (window.nsh) window.nsh.postMessage(JSON.stringify(info));
    });
  };
  // A freshly loaded document cannot measure SVG text until it has been laid out, so mermaid's
  // first layout pass fails ("Could not find a suitable point"); retry with backoff instead.
  var attempt = 0;
  var clearTemp = function () {
    Array.prototype.forEach.call(document.querySelectorAll('[id^="ddiagram-"]'), function (node) { node.remove(); });
  };
  var render = function () {
    if (!window.mermaid) {
      document.getElementById("p").style.display = "none";
      document.getElementById("e").textContent = "mermaid.js 未加载：检查 assets/mermaid.min.js";
      report();
      return;
    }
    attempt += 1;
    mermaid.initialize({ startOnLoad: false, theme: ${dark ? '"dark"' : '"default"'} });
    mermaid.render("diagram-" + attempt, code).then(function (result) {
      clearTemp();
      document.getElementById("e").textContent = "";
      document.getElementById("p").style.display = "none";
      document.getElementById("d").innerHTML = result.svg;
      report();
    }).catch(function (error) {
      clearTemp();
      if (attempt < 10) { setTimeout(render, attempt * 100); return; }
      document.getElementById("p").style.display = "none";
      document.getElementById("e").textContent = String((error && error.message) || error);
      report();
    });
  };
  render();
</script></body></html>`;
}

function htmlFor(code: string): string {
  const source = mermaidSource();
  if (!source) return "";
  const dark = colorScheme() === "dark";
  const key = `${dark ? "d" : "l"}:${code}`;
  let html = cache.get(key);
  if (!html) {
    if (cache.size > 24) cache.clear();
    html = buildHtml(code, source, dark);
    cache.set(key, html);
  }
  return html;
}

/** One mermaid diagram, drawn by mermaid.js inside a web view that reports its own height. */
export function Mermaid(props: { code: string }) {
  const height = signal(0);
  // A web view inside a text view's custom node is measured by the host, not by the web layout:
  // Android ignores the parent's height and enlarges it over the page, so give it one explicitly.
  const h = () => (height() > 0 ? height() : 200);
  return (
    <View
      class="my-2 w-full overflow-hidden rounded-(--radius) border border-border bg-card"
      style={{ height: h() }}
    >
      <WebView
        html={htmlFor(props.code)}
        scrollable={false}
        zoomable={false}
        style={{ width: "100%", height: h() }}
        onMessage={(e) => {
          try {
            const info = JSON.parse(String(e.data)) as { h?: unknown };
            const next = typeof info.h === "number" ? info.h : 0;
            if (next > 0 && Math.abs(next - height()) > 1) height.set(Math.ceil(next));
          } catch {}
        }}
      />
    </View>
  );
}
