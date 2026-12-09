# 接手 CatPaw 桌面端设计

在 `visual_design` 分支继续设计。先用主 Demo 走一遍用户路径，再用 Design System 找可复用的组件。项目的设计 Skill 已随分支提供。

## 第一次打开

```sh
git clone --branch visual_design git@github.com:tianyiliu1905/catpaw-redesign.git
cd catpaw-redesign
python3 -m http.server 8000
```

已有检出的同事可切到并更新 `visual_design`，从仓库根目录执行最后一条命令。主 Demo 使用原生 HTML、CSS 和 JavaScript，启动静态服务即可。

| 打开哪里 | 用来做什么 |
| --- | --- |
| [主 Demo](http://localhost:8000/index.html) | 从首页或左侧任务进入对话，操作输入框、资料库和右侧工作区。这里是修改前复现、修改后验收的入口。 |
| [Design System](http://localhost:8000/catpaw-design-system.html) | 查找组件并试用。打开「研发模式」后点选示例控件，可以读到宽高、内边距、圆角等实测值；关闭后可继续操作示例。 |
| [设计词典](../design.md) | 按组件、布局区域或 token 查设计意图和适用场景，沿条目里的链接找到共享样式。 |
| [图标预览](http://localhost:8000/icon-preview.html) | 查线性图标的语义和轮廓。新增图标先在预览页补齐，再接入主界面。 |

## 让 Agent 使用项目的设计 Skill

以仓库根目录打开 Codex。新增或微调可见的 HTML 页面、组件、交互原型时，使用 `$html-demo-design`。其他 Agent 可以直接读取[同一份 SKILL.md](../.agents/skills/html-demo-design/SKILL.md)。例如，把这句话交给 Agent：

> 用 $html-demo-design 在资料库工具栏加一个带图标的主按钮。先查 design.md 和 Design System 里的「＋ 创建」，复用它的样式，在实际工具栏验证默认、悬停和键盘聚焦状态。

以这个按钮为例，完整路径只有三步：

1. **找参照。** 在主 Demo 打开资料库，找到「＋ 创建」。再读设计词典里的 Button 条目，打开 [32px 主按钮示例](http://localhost:8000/catpaw-design-system.html#primary-button-32)，确认它适合当前操作。
2. **复用样式。** 沿示例找到[共享按钮样式](../catpaw-primary-button.css)，复用 `.catpaw-primary-regular.catpaw-toolbar-create`。32px 高度、16px 图标、4px 图文间距，以及图标侧 12px、文字侧 16px 的内边距都由现有样式提供。项目已定义的规格优先于 Skill 里的通用起始值。
3. **在同一状态下对照。** 回到主 Demo，分别悬停新按钮与参照按钮，再用 Tab 聚焦、用键盘触发新按钮。若修改了共享样式，也在 Design System 示例上验收一次。

做全新页面时，先明确用户要完成的主要动作、最先要看到的信息，再选已有组件和布局。完成后走通主流程，在支持的较窄窗口检查换行。做局部修改时，先明确要对齐的属性和状态，验收集中在这一处。

## 源码与设计依据

- 主 Demo 从根目录 [index.html](../index.html) 启动。[styles.css](../styles.css) 定义主题和语义 token，[app.js](../app.js) 处理主要交互。资料库等功能有独立模块，例如 [library-page.js](../library-page.js) 和 [library-page.css](../library-page.css)。开发时改根目录源码；分发目录里可能有同名副本。
- 用户最新要求和 [design.md](../design.md) 决定目标行为；当前行为以 Demo 和源码为准。`DECISIONS.md` 是设计者的过程记录，仅在追溯历史时查阅。
- 只调整某个使用场景时，将改动放在对应模块。更新共享规则时，一并核对组件样式、设计词典和 Design System 示例。新增颜色角色时，在 [styles.css](../styles.css) 配齐浅色与深色主题映射。
- [设计策略汇报](../design-strategy-slides.html) 会嵌入主 Demo 的部分场景。改到这些场景时，也按实际嵌入尺寸查看效果。`$html-demo-design` 适用于嵌入的交互界面，幻灯片本身沿用汇报的排版规则。
