# Markdown

用 [Native Shell（nsh）](https://nsh.dev/zh-CN/docs/) 的 TSX 写的跨平台 Markdown 编辑器：桌面端与手机端共用一份代码，编辑基于 `nsh/base` 的 `RichEditor`，预览基于 `TextView`，Mermaid 图表用 mermaid.js 渲染。

## 下载

- **macOS**：从 [Releases](https://github.com/nabaonan/md-editor/releases/latest) 按芯片下载 `Markdown_arm64_<版本>.dmg`（Apple 芯片）或 `Markdown_x86_64_<版本>.dmg`（Intel），版本号即 Release 标签（如 `Markdown_arm64_1.1.1.dmg`），打开 dmg 把 `Markdown.app` 拖进「应用程序」（ad-hoc 签名、未公证，首次打开请右键 →「打开」）。
- **Web**：下载 `Markdown-web.tar.gz`，解压后用任意静态服务器托管 `Markdown/` 目录。
- **Windows / Linux / iOS / Android**：在对应系统上执行 `nsh package --target <target>` 自行打包。

## 开发

```sh
nsh run              # 桌面端热更新
nsh run --target web # 浏览器
nsh check && nsh test
```

## 持续集成与发布

- `.github/workflows/ci.yml`：`main` 分支与 PR 上执行 `nsh check` + `nsh test`。
- `.github/workflows/release.yml`：推送 `v*` 标签时打包 macOS（`x86_64` 与 `arm64` 两个 dmg，`--sign -`）与 Web，并用 `GITHUB_TOKEN` 创建 Release。
- 本地出 dmg：`scripts/make-dmg.sh arm64`（或 `x86_64`），版本默认取 `nsh.json`，产物 `Markdown_<arch>_<version>.dmg`。
- 发版：`scripts/release.sh`——默认第三位 +1（`1.1.0 → 1.1.1`），也可 `minor` / `major`；它改 `nsh.json` 的 `version` 与 `build`、跑 `nsh check` 和 `nsh test`、提交 `release: vX.Y.Z`、打同名 tag 并推送。`scripts/release.sh --dry-run` 只显示将要发的版本。

## 功能

- **四种模式**，在「视图」菜单里切换：
  - **所见即所得**（`Mod+1`）：`RichEditor` 富文本编辑 Markdown（标题、粗体/斜体/删除线、行内代码、链接、引用、列表、任务列表、代码块、分割线），输入 Markdown 语法/快捷键即时转换。
  - **源码模式**（`Mod+2`）：`nsh/base` 的 `Editor` 直接编辑 Markdown 源码（行号、语法高亮、软换行）。
  - **分屏模式**（`Mod+3`）：宽屏左右并排、窄屏上下排列；两栏联动滚动——点击或移动光标时预览跟到对应位置，在任一栏里滚动时另一栏也按比例跟到同一处。
  - **预览模式**（`Mod+4`）：只显示 `TextView` 渲染结果。
- **菜单**：页面顶部只保留文件名和菜单入口，操作都在菜单里。
  - macOS / Windows：系统应用菜单栏「文件」（打开…、保存、另存为…）与「视图」（四种模式，带勾选与快捷键）；Linux 在标题栏下方显示 nsh 的 `MenuBar`。
  - 手机：一个 `⋯` `MenuButton`，打开系统菜单（文件 / 视图）。
  - 浏览器：一个 `⋯` 弹出菜单（Web 没有系统菜单）。
- **快捷操作（右键菜单）**：在任意模式的内容区右键（手机上长按手指）都在指针处弹出同一份菜单，按组列出常用操作——加粗/斜体/删除线/行内代码；标题 1–3、引用、无序/有序/任务列表；插入表格、Mermaid 图、链接、图片、分割线；底部是四种模式的切换（当前模式带勾选）：所见即所得、源码模式、分屏模式、预览模式。这些编辑命令直接作用在 `RichEditor` 上，所以只有「所见即所得」可用，其他模式下显示为置灰。菜单只有一份数据（`quickMenu`）：桌面端交给系统的 `Menu.popup`，因此源码编辑器、预览的 `TextView` 这类会自己吞掉右键的视图也能弹出；网页/手机用 `Overlay` + `Menu` 自己画。
- **预览**：nsh 原生 `TextView` 渲染 Markdown（GFM 表格、任务列表、代码块、引用、`> [!TIP]` 提示块等）；关闭了 `TextView` 的数学公式（`options={{ math: false }}`），否则以 `\[ … \]` 或 `$ … $` 写的普通文字会被当成公式整行吞掉；宽屏（≥ 900）并排，窄屏上下排列。图片按原尺寸显示（最宽不超过正文宽度）：紧贴在文字下一行的图片行会先被拆成独立段落（`blockImages`），否则 CommonMark 会把「文字 + 图片」并成一段，图片只能渲染成「行内三个字高」的小图；真正写在同一句里的行内图片仍按行内尺寸显示。
- **Mermaid**：` ```mermaid ` 代码块由本地打包的 mermaid.min.js（11.17.2）渲染为 SVG；WebView 内自适应图高并回传高度；跟随系统深浅色；源码修改后重新渲染。
- **文件**：桌面端「打开 / 保存 / 另存为」走系统文件对话框（`nsh/desktop` + `fs/promises`）；监听系统「打开文件」事件，所以 Finder 双击/右键「打开方式」选 Markdown、或终端 `open -a Markdown xxx.md` 都会直接载入该文件。手机端保存写入应用内 `Storage`。
- **自动保存**：编辑内容 500 ms 防抖写入 `Storage`，重启后恢复；状态栏显示未保存/已保存、字数与行数。
- **热更新**：`nsh run` 开发服务器监听源码，保存即重建并推送到已连接的设备/浏览器。

## 结构

| 文件 | 职责 |
| --- | --- |
| `App.tsx` | 入口：`start()` 初始化会话与 Mermaid，`mount(<Window><App/></Window>)` |
| `src/App.tsx` | 布局与菜单：文件名 + 菜单入口、四种模式的视图、状态栏；系统菜单 / `MenuButton` / 弹出菜单三条路径 |
| `src/doc.ts` | 状态与文档操作：`markdown` / `dirty` / `sourcePath` 信号、富文本会话创建与同步（`syncSession`）、打开/保存/自动保存 |
| `src/Editor.tsx` | `RichEditor` 封装：节点与标记的样式表、`getMarkdown()` 同步到 `markdown` 信号 |
| `src/SourceEditor.tsx` | 源码模式：`Editor`（markdown 语言）与光标行回调 |
| `src/Preview.tsx` | `Scroll` + `TextView`，注册 `mermaid` 自定义节点；测量视口/内容高度并提供 `followPreview` |
| `src/sync.ts` | 两栏联动：`previewY` / `lineAtY` 在源码行号与滚动偏移之间换算，`showLineInPreview` / `showLineInSource` 驱动两侧滚动，`settling()` 挡住自己滚动产生的回声事件 |
| `src/Mermaid.tsx` | mermaid.js 原文加载（`?url` + `fetch`）、每图 HTML 构建与缓存、WebView 高度回传 |
| `assets/mermaid.min.js` | 随应用打包的 mermaid 11.17.2 |
| `App.test.tsx` | 无头测试：手机菜单与预览、桌面模式切换、分栏滚动同步、Web 菜单、行号映射 |

## 运行

需要已安装 `nsh` CLI（0.11）。在项目目录：

```sh
nsh run --target macos        # 本机桌面窗口，改源码即热更新
nsh run --target web --port 8795   # 浏览器：http://127.0.0.1:8795/
nsh run --target ios          # iOS 模拟器（需 Xcode）
nsh run --target android      # Android 模拟器/设备（需 SDK）
nsh package --target web      # 产出静态站点到 out/
```

其他目标：`windows`、`linux`（见 nsh 文档）。

## 校验

```sh
nsh check   # TS 类型检查
nsh test    # 无头 UI 测试（App.test.tsx）
```

> 无头测试只跑到布局/文本层，不绘制 WebView；Mermaid 实际渲染已在 Web 目标上验证（iframe 出现 1 个 `<svg>`、5 个 `.node`、边标签「是/否」，高度回传后图表容器自适应）。分栏两向滚动同步在无头测试（键盘移动光标）、Web 目标（程序化滚动两侧）与 macOS 目标（触控板/滚轮分别滚两栏）上都已验证。Android 模拟器上四种模式、图表渲染、分栏与长按快捷菜单也都已逐项看过。

## 设计说明与已知边界

- mermaid.js 以 `assets/mermaid.min.js?url` 导入并由 `fetch` 读取，这样 `nsh run`、`nsh build`、打包后的各平台都随应用携带同一份文件。
- 每个 Mermaid 图把 mermaid.js 原文内联进自己的 WebView `html`（约 3.5 MB，按「源码 + 主题」缓存，最多 24 条）；图很多时可改为一次性渲染多图或远程加载。
- 文本视图自定义节点里的 WebView 由宿主量测：Android 会忽略父容器的 flex 高度、把 WebView 撑到整页，所以要同时给宽高一个显式值；高度仍由页面脚本 `postMessage` 回传。图表渲染完成前页面显示「图表渲染中…」，Android 模拟器上首次渲染约需数秒。
- 分栏同步按「行号 / 总行数」比例映射滚动范围（预览一侧的 `maxY` 来自预览的布局/滚动事件），不是按 Markdown 块锚点精确对齐：富文本块、表格、Mermaid 图与源码行不是一一对应，比例映射会有偏差。
- `blockImages` 只识别「整行只有一个 `![alt](url)`」的行（URL 里带右括号的行也不会被识别），`<img>` 与列表/引用里的图片行不处理，仍按原 Markdown 段落规则渲染。
- 手机端 `MenuButton` 的菜单无法在无头测试中打开（测试里用 `Mod+1…4` 快捷键覆盖模式切换）。
- **表格**：`.nsh` 的 `StarterKit` 里没有表格，编辑器在 `createRichEditor` 时加了 `TableKit`，所以 GFM 管道表格在「所见即所得」里是真正的表格（可编辑单元格、桌面端可拖列宽、抓手可移动行列），`getMarkdown()` 也写回管道表格——**但单元格里带图片（如 shields 徽章）的表格**会被 nsh 序列化成 HTML `<table>`（内容不丢，GitHub 也能渲染）；纯文字/链接/加粗的单元格仍是管道表格。
- **Mermaid 只在「分屏 / 预览」渲染**：富文本里 mermaid 代码块仍显示源码，图由预览的 `TextView` 交给 WebView 画。
- 首次从桌面/文稿/下载目录「打开方式」打开文件时，macOS 会弹出「Markdown 想访问桌面文件夹中的文件」的系统授权提示，点「允许」后即可读取；若点「不允许」，状态栏会显示打开失败。
- 与 Typora 相比尚未做的：文件树/大纲侧栏、主题切换、导出（HTML/PDF）、专注/打字机模式、图片粘贴与上传、数学公式、图表内缩放/平移、多窗口、查找替换界面。当前以最小可用核心为目标，可按需逐项扩。
- 手机端的「打开」结果不会写回原文件路径；内容保存在应用内存储。
