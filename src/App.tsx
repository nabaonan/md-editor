import { computed, effect, keymap, Overlay, platform, safeArea, signal, Text, View, windowSize } from "nsh";
import {
  MenuBar,
  MenuButton,
  Menu as PopupMenu,
  MenuItem as MenuRowItem,
  MenuSeparator as MenuRowSeparator,
  ContextMenu as QuickMenu,
  command,
  insertContent,
  toggleList,
  toggleMark,
  type MenuButtonItem,
  type RichCommand,
} from "nsh/base";
import { isAvailable as desktop, Menu as AppMenu } from "nsh/desktop";
import { Editor } from "./Editor";
import { markdown, dirty, autosave, open, ready, save, fileName, session, sourcePath, status, syncSession } from "./doc";
import { Preview } from "./Preview";
import { followPreview } from "./sync";
import { SourceEditor } from "./SourceEditor";

const MODES = ["rich", "source", "split", "preview"] as const;
type Mode = (typeof MODES)[number];
const MODE_LABELS: Record<Mode, string> = {
  rich: "所见即所得",
  source: "源码模式",
  split: "分屏模式",
  preview: "预览模式",
};
const MODE_KEYS = ["mod+1", "mod+2", "mod+3", "mod+4"];

const QUICK_POPUP = "min-w-[230px] rounded-lg border border-border bg-popover p-1 shadow-lg";
const QUICK_ITEM = "h-7 flex flex-row items-center gap-2 rounded-md px-2 hover:bg-accent focus:bg-accent disabled:opacity-40";

/** A row of the document's quick actions, as `quickMenu` builds them. */
type QuickAction =
  | { separator: true }
  | { label: string; hint?: string; checked?: boolean; disabled?: boolean; onSelect: () => void };

export function App() {
  const mode = signal<Mode>("rich");
  // Where the app's own menu opens once a view that keeps its own context menu (the source
  // editor, the preview's text) asks for one: the pointer's place in the root view.
  const menuAt = signal<{ x: number; y: number } | null>(null);
  const wide = computed(() => windowSize().width >= 900);
  const nativeMenu = platform.os === "macos" || platform.os === "windows";
  const mobile = platform.os === "ios" || platform.os === "android";
  const linuxMenuBar = platform.os === "linux" && desktop;
  const popupMenu = !desktop && !mobile;

  function setMode(next: Mode) {
    // Source-mode edits live in `markdown`; the rich editor reads its own session, so bring it along.
    if (next === "rich") syncSession();
    mode.set(next);
  }

  function run(id: string) {
    if (id === "open") void open();
    else if (id === "save") void save();
    else if (id === "saveAs") void save(true);
    else if (id.startsWith("mode:")) setMode(id.slice(5) as Mode);
  }

  // Quick actions for the document: a secondary click (a held finger on touch screens) opens them
  // where the pointer is. Rich-text commands go through the editor session; they need the rich
  // editor mounted, so the other views disable them.
  const apply = (make: () => RichCommand) => {
    const editor = session.current;
    if (!editor) return;
    try {
      editor.run(make());
    } catch {
      // The schema has no such command (an extension is off); the item does nothing.
    }
  };
  const inRich = () => mode() === "rich";
  const mark = (name: string) => () => apply(() => toggleMark(name));
  const heading = (level: number) => () => apply(() => command("toggleHeading", { level }));
  const list = (listName: string, itemName: string) => () => apply(() => toggleList(listName, itemName));
  const block = (name: string) => () => apply(() => command(name));
  const snippet = (text: string) => () => apply(() => insertContent(text, "markdown"));

  /** The quick actions of the document, in one list every menu draws. */
  const quickMenu = (): QuickAction[] => {
    const rich = (label: string, hint: string, onSelect: () => void): QuickAction => ({
      label,
      hint,
      disabled: !inRich(),
      onSelect,
    });
    return [
      rich("加粗", "⌘B", mark("bold")),
      rich("斜体", "⌘I", mark("italic")),
      rich("删除线", "⇧⌘X", mark("strike")),
      rich("行内代码", "⌘E", mark("code")),
      { separator: true },
      rich("标题 1", "⌥⌘1", heading(1)),
      rich("标题 2", "⌥⌘2", heading(2)),
      rich("标题 3", "⌥⌘3", heading(3)),
      rich("引用", "⇧⌘B", block("toggleBlockquote")),
      rich("无序列表", "⇧⌘8", list("bulletList", "listItem")),
      rich("有序列表", "⇧⌘7", list("orderedList", "listItem")),
      rich("任务列表", "⇧⌘9", block("toggleTaskList")),
      { separator: true },
      rich("插入表格", "", snippet("| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |")),
      rich("插入 Mermaid 图", "", snippet("```mermaid\ngraph TD\n  A[开始] --> B[结束]\n```")),
      rich("插入链接", "⌘K", snippet("[链接文字](https://)")),
      rich("插入图片", "", snippet("![图片说明](https://)")),
      rich("插入分割线", "", snippet("---")),
      { separator: true },
      ...MODES.map(
        (m): QuickAction => ({
          label: MODE_LABELS[m],
          checked: mode() === m,
          onSelect: () => setMode(m),
        }),
      ),
    ];
  };

  /** The quick actions as menu rows, for the menus the app draws itself. */
  const quickMenuRows = () =>
    quickMenu().map((item, i) =>
      "separator" in item ? (
        <MenuRowSeparator class="mx-1 my-1 h-px bg-border" />
      ) : (
        <MenuRowItem
          {...(item.checked === undefined ? {} : { role: "menuitemradio" as const })}
          class={QUICK_ITEM}
          disabled={item.disabled}
          checked={item.checked}
          indicator={item.checked === undefined ? undefined : <Text>✓</Text>}
          indicatorClass="w-4 opacity-0 transition-opacity checked:opacity-100"
          onSelect={item.onSelect}
        >
          <View class="flex w-full flex-row items-center justify-between gap-6">
            <Text class="text-[13px]">{item.label}</Text>
            <If when={item.hint !== undefined && item.hint !== ""}>
              <Text class="text-xs text-muted-foreground">{item.hint ?? ""}</Text>
            </If>
          </View>
        </MenuRowItem>
      ),
    );

  /** Opens the quick actions where a view asked for one: the system's menu on the desktops (the
   * views' own context menu hands the press on), the app's popup elsewhere. */
  function openQuickMenu(at: { x: number; y: number }) {
    if (!desktop) {
      menuAt.set(at);
      return;
    }
    void AppMenu.popup(
      quickMenu().map((item) =>
        "separator" in item
          ? { type: "separator" as const }
          : {
              label: item.hint ? `${item.label}  ${item.hint}` : item.label,
              disabled: item.disabled,
              checked: item.checked,
              onSelect: item.onSelect,
            },
      ),
      at,
    );
  }

  // macOS and Windows show these in the system menu bar. Linux sends the same menu to the host
  // but does not display it, so it draws the menu itself below; the web and phones use the
  // menu control and the shortcuts bound further down instead.
  //
  // Choosing a mode rebuilds the menu for its check mark. AppKit's menu bar breaks when the
  // application menu is replaced from inside a menu item's own action, so install it right
  // after that action instead (and coalesce the rebuilds).
  let pendingMenu: number | undefined;
  effect(() => {
    if (!desktop) return;
    void mode();
    if (pendingMenu !== undefined) clearTimeout(pendingMenu);
    pendingMenu = setTimeout(() => {
      pendingMenu = undefined;
      const current = mode();
      AppMenu.setApplicationMenu([
        {
          label: "文件",
          submenu: [
            { label: "打开…", shortcut: "mod+o", onSelect: () => run("open") },
            { label: "保存", shortcut: "mod+s", onSelect: () => run("save") },
            { label: "另存为…", shortcut: "mod+shift+s", onSelect: () => run("saveAs") },
          ],
        },
        {
          label: "视图",
          submenu: MODES.map((m, i) => ({
            label: MODE_LABELS[m],
            shortcut: MODE_KEYS[i],
            checked: current === m,
            onSelect: () => setMode(m),
          })),
        },
      ]);
    }, 0);
  });

  // Menu shortcuts do not exist without a displayed menu: Linux, the web and phones.
  if (!nativeMenu) {
    keymap.bind({
      "mod+o": () => void open(),
      "mod+s": () => void save(),
      "mod+shift+s": () => void save(true),
      "mod+1": () => setMode("rich"),
      "mod+2": () => setMode("source"),
      "mod+3": () => setMode("split"),
      "mod+4": () => setMode("preview"),
    });
  }

  const mobileItems = computed<MenuButtonItem[]>(() => [
    {
      id: "file",
      label: "文件",
      inline: true,
      items: [
        { id: "open", label: "打开…" },
        { id: "save", label: "保存" },
        { id: "saveAs", label: "另存为…" },
      ],
    },
    {
      id: "view",
      label: "视图",
      singleSelection: true,
      items: MODES.map((m) => ({ id: `mode:${m}`, label: MODE_LABELS[m], checked: mode() === m })),
    },
  ]);

  const stats = computed(() => {
    const text = markdown();
    return { chars: text.replace(/\s/g, "").length, lines: text.split("\n").length };
  });

  return (
    <View class="h-full flex flex-col bg-background text-foreground">
      <View
        class={`flex flex-row items-center gap-2 border-b border-border px-3 pb-2 ${mobile ? "" : "py-2"}`}
        style={mobile ? { paddingTop: safeArea().top + 8 } : undefined}
      >
        <Text class="text-sm font-medium">{`${fileName()}${dirty() ? " •" : ""}`}</Text>
        <View class="flex-1" />
        <If when={linuxMenuBar}>
          <MenuBar
            titleClass="h-7 justify-center rounded-md px-2.5 text-[13px] hover:bg-accent"
            popupClass="min-w-[200px] rounded-lg border border-border bg-popover p-1 shadow-lg"
            itemClass="h-7 gap-2 rounded-md px-2 text-[13px] hover:bg-accent disabled:opacity-50"
            checkClass="w-3.5"
            shortcutClass="text-xs text-muted-foreground"
            separatorClass="mx-1 my-1 h-px bg-border"
          />
        </If>
        <If when={mobile}>
          <MenuButton items={mobileItems()} onSelect={(e) => run(e.id)}>
            <View
              role="button"
              accessibilityLabel="菜单"
              testID="menu-trigger"
              class="rounded-md px-2 py-0.5 hover:bg-accent"
            >
              <Text class="text-base leading-5 text-muted-foreground">⋯</Text>
            </View>
          </MenuButton>
        </If>
        <If when={popupMenu}>
          <PopupMenu
            placement="bottom"
            align="end"
            offset={4}
            popupClass="min-w-[180px] rounded-lg border border-border bg-popover p-1 shadow-lg"
            trigger={
              <View
                role="button"
                accessibilityLabel="菜单"
                testID="menu-trigger"
                class="rounded-md px-2 py-0.5 hover:bg-accent"
              >
                <Text class="text-base leading-5 text-muted-foreground">⋯</Text>
              </View>
            }
          >
            <MenuRowItem
              class="flex-row gap-2 rounded-md py-2 pl-9 pr-3 hover:bg-accent focus:bg-accent"
              onSelect={() => run("open")}
            >
              <Text class="text-[13px]">打开…</Text>
            </MenuRowItem>
            <MenuRowItem
              class="flex-row gap-2 rounded-md py-2 pl-9 pr-3 hover:bg-accent focus:bg-accent"
              onSelect={() => run("save")}
            >
              <Text class="text-[13px]">保存</Text>
            </MenuRowItem>
            <MenuRowItem
              class="flex-row gap-2 rounded-md py-2 pl-9 pr-3 hover:bg-accent focus:bg-accent"
              onSelect={() => run("saveAs")}
            >
              <Text class="text-[13px]">另存为…</Text>
            </MenuRowItem>
            <MenuRowSeparator class="mx-1 my-1 h-px bg-border" />
            <Each of={[...MODES]}>
              {(m) => (
                <MenuRowItem
                  role="menuitemradio"
                  checked={mode() === m()}
                  class="flex-row gap-2 rounded-md px-3 py-2 hover:bg-accent focus:bg-accent checked:font-semibold"
                  indicatorClass="w-4 opacity-0 transition-opacity checked:opacity-100"
                  indicator={<Text>✓</Text>}
                  onSelect={() => setMode(m())}
                >
                  <Text class="text-[13px]">{MODE_LABELS[m()]}</Text>
                </MenuRowItem>
              )}
            </Each>
          </PopupMenu>
        </If>
      </View>

      <View class="flex-1 flex min-h-0">
        <If when={ready()}>
          <QuickMenu
            popupClass={QUICK_POPUP}
            trigger={
              <View class={wide() ? "flex-1 flex flex-row min-h-0" : "flex-1 flex flex-col min-h-0"}>
                <If when={mode() === "rich"}>
                  <Editor />
                </If>
                <If when={mode() === "source" || mode() === "split"}>
                  <SourceEditor
                    value={markdown()}
                    lines={markdown().split("\n").length}
                    onChange={(text) => {
                      markdown.set(text);
                      dirty.set(true);
                      autosave(text);
                    }}
                    onCaretLine={(line) => followPreview(line, markdown().split("\n").length)}
                    onContextMenu={(at) => openQuickMenu(at)}
                  />
                </If>
                <If when={mode() === "split"}>
                  <View class={wide() ? "w-px bg-border" : "h-px bg-border"} />
                </If>
                <If when={mode() === "preview" || mode() === "split"}>
                  <Preview
                    follow={mode() === "split"}
                    lines={markdown().split("\n").length}
                    onContextMenu={(at) => openQuickMenu(at)}
                  />
                </If>
              </View>
            }
          >
            {quickMenuRows()}
          </QuickMenu>
        </If>
        <If when={!ready()}>
          <Text class="p-6 text-sm text-muted-foreground">加载中…</Text>
        </If>
      </View>

        <If when={menuAt() !== null}>
          <Overlay
            anchor={menuAt()}
            placement="bottom"
            align="start"
            margin={8}
            onPressOutside={() => menuAt.set(null)}
            onCancel={() => menuAt.set(null)}
          >
            <PopupMenu
              open
              presentation="popover"
              popupClass={QUICK_POPUP}
              trigger={<View class="w-0 h-0" />}
              onOpenChange={(e) => {
                if (!e.open) menuAt.set(null);
              }}
            >
              {quickMenuRows()}
            </PopupMenu>
          </Overlay>
        </If>

      <View
        class="flex flex-row items-center gap-3 border-t border-border px-3 pt-1.5"
        style={{ paddingBottom: (mobile ? safeArea().bottom : 0) + 6 }}
      >
        <Text class="text-xs text-muted-foreground">{status()}</Text>
        <View class="flex-1" />
        <If when={sourcePath()}>
          <Text class="text-xs text-muted-foreground">{sourcePath()}</Text>
        </If>
        <Text class="text-xs text-muted-foreground">{`${stats().chars} 字符 · ${stats().lines} 行`}</Text>
      </View>
    </View>
  );
}
