import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { App } from "./src/App";
import { start } from "./src/doc";

// ponytail: 保存/打开走桌面 FileDialog，移动端退回应用内存储；侧边文件树、大纲、快捷键菜单在需要时再加。
start();

mount(() => (
  <Window id="main">
    <App />
  </Window>
));
