# CatPaw Desktop Design Dictionary

Use this dictionary for the controls, screen regions, and design tokens in the desktop demo. The demo can simulate tasks, AI replies, file paths, a browser, and a terminal. Describe a connection to a service, disk, or system application only when the implementation provides it. See the [README](./README.md) to run the demo.

| Category | Entries |
| --- | --- |
| [Component](#component) | [Button](#button) · [Checkbox](#checkbox) · [Composer](#composer) · [Dialog](#dialog) · [Icon](#icon) · [Menu](#menu) · [Tab](#tab) · [Toast](#toast) · [Tooltip](#tooltip) |
| [Layout](#layout) | [Sidebar](#sidebar) · [Main area](#main-area) · [Conversation area](#conversation-area) · [Summary](#summary) · [Workspace](#workspace) |
| [Design token](#design-token) | [Color](#color) · [Typography](#typography) · [Spacing](#spacing) · [Radius](#radius) · [Shadow](#shadow) |

## Component

### Button

- **Button label weight.** Use `--weight-button` (450) across button sizes, variants, and interaction states. Inside a [compact action menu](#compact-action-menu), command labels use the regular menu weight (400).
- **Primary button.** Use `.catpaw-primary-regular` or `.catpaw-primary-small` for the corresponding design-system button. Both variants share their hover fill and keyboard focus outline. See the [button styles](./catpaw-primary-button.css) and [button examples](./catpaw-design-system.html#buttons).
- **32 px primary button.** The Library toolbar’s “＋ 创建” is the reference for a primary action with a leading icon. Use `.catpaw-primary-regular.catpaw-toolbar-create` with a fixed 32 px height, 8 px corner radius and no border. Center a 16 px icon and a 14 px label (22 px line height, weight 450) with a 4 px gap. Apply 12 px of padding on the icon side and 16 px on the label side. Use `--ds-fill-10` and `--ds-text-7` for the surface and foreground, and `--ds-fill-8` on hover. See the [32 px reference button](./catpaw-design-system.html#primary-button-32).
- **Plus button.** In either composer, “添加信息” (`.composer-add-trigger`) opens the [content picker](#content-picker). In the workspace tab bar, “＋ 新建工作区” opens the [workspace creation menu](#workspace-creation-menu).
- **Task actions button.** The current sidebar ellipsis (`.row-act[data-act="task-more"]`) opens the [compact action menu](#compact-action-menu). The intended trigger for a future task-row design is a triangle. A request for the compact menu refers to its appearance and behavior. Move the trigger only when requested, updating its accessible label and keyboard handling together. In `app.js`, `attachTaskActions()` creates the ellipsis and `handleRowAct()` handles activation.
- **Disclosure button.** Within the conversation, `.conversation-subagent-toggle` expands the initially collapsed list of child agents. See `renderConversationSubagents()` in `app.js`.

### Checkbox

Use the shared **14 × 14 px** `.ds-checkbox` across file lists, picker dialogs, and multi-select rows, with a 4 px corner radius (`--checkbox-radius`) and a 1 px border. An unchecked checkbox uses a transparent fill and `--ds-text-5` border so row hover surfaces show through cleanly. Checked and indeterminate states use `--ds-primary-3` for both fill and border, with a `--ds-text-7` indicator (`7 × 3 px`, `1.5 px` stroke checkmark; `8 × 2 px` minus bar). Pair the 14 px checkbox with **14 / 22 px** (`--type-md` / `--line-md`) regular-weight (`400`, `--weight-body`) labels across dialogs, selection lists, and Library file tables, keeping the weight unchanged when checked, with an **8 px** (`--space-2`) horizontal gap between the checkbox, 18 px file icon, and label, vertically centered. See the [interactive checkbox example](./catpaw-design-system.html#checkbox) and [shared checkbox styles](./catpaw-checkbox.css).

### Composer

Display “内容由 AI 生成” centered below each chat input surface, including home, main conversations, subagent conversations, and fullscreen editing. Use 12 px regular text with a 16 px line height, the auxiliary text color, and an 8 px top gap. When a question card replaces the main input, keep one attribution below that card.

The home and conversation composers reserve at least two lines and grow when the input exceeds that space. On the home page, two levels of prompt suggestions and a set of examples help users start a task. Suggestions can fill the composer with editable text. Inside a task, the composer stays at the bottom while the conversation scrolls.

### Conversation questions

When a reply needs a choice, show the question card in the composer’s place. Keep the original request visible. For standard clarification questions, use numbered options with a visible selected state and enable confirmation after a selection. For expert-team recruitment, activating an option starts the selected team immediately. Explain the skip fallback in context and restore the composer when the question is resolved. The clarification flow and expert-team recommendation share `renderQuestionCard()` and the styles in `clarification-demo.css`. See the [interactive question card](./catpaw-design-system.html#conversation-question).

### Conversation Fork (V1)

- Offer a direct “分支到新对话” action button after Copy/Like/Dislike on completed assistant replies, including history. Reuse message-action states, `data-tooltip`, and `icon-preview.html`'s `branch` outline.
- “分支到新对话” immediately opens a new conversation titled “(1)来源对话名称”. The new title can be renamed independently. Copy history through the selected reply, give messages/replies independent IDs, retain attachments/citations/artifact associations/completed tools, and do not replay tools or inherit background work, queues or drafts. Files remain shared demo resources; no file rollback or environment isolation.
- Append a persistent source divider with the branch icon, secondary “接续自”, a blue source-name link and horizontal rules. Scroll to the inherited history's end and focus the empty composer without generating. Repeated and nested forks are allowed; inherited dividers remain.
- Source links have no underline at rest. On hover, underline in the same blue as the title. Active sources open and locate the original reply if it still exists. Archived sources show “原对话已归档” with “取消归档并打开”. Trashed sources show “原对话已移入回收站” with an inline link to the session's recycle bin and “恢复并打开”. Both action toasts offer Close and last 6 seconds. Permanently deleted sources retain their title and show “原对话已删除，无法打开” for 3 seconds. Archive and recycle bin state follows the Demo's session-based conversation storage.
- Branches use the demo's existing in-memory lifetime and reset on reload.

### Dialog

Content dialogs grow to fit their content up to 720 px (`--dialog-max-height`). Also cap their height at the available application window height minus 64 px, leaving at least 32 px above and below (`--dialog-window-inset`). Measure against the CatPaw window, including embedded and compact layouts. Keep action footers visible and scroll the body when the limit is reached. Short content does not stretch to the maximum height.

Contain modal dimming within the application window and clip it to the window's rounded corners. The surrounding desktop wallpaper stays visible at its original brightness. For native dialogs, use a transparent `::backdrop` and render the dimming layer inside the window while retaining native modal focus and Escape handling. The expert and expert-team detail popup follows this rule. It shares the WeCom document import dialog's **588 px** width.

Dialog width tiers: **360 px** for single-line inputs and short confirmations (the simulated file picker also uses it, for demo purposes only), **460 px** for “移动到” and project creation, and **588 px** for expert details and WeCom document import.

Single-line name fields and short confirmation dialogs (including Library creation, batch deletion, and WeCom unbind confirmation) share the smallest **360 px** dialog width tier with 20 px padding. Single-line name fields use an 8 px corner radius (`--radius-sm`) and 10 px of inline padding on each side, with 8 px of vertical padding in the Library creation dialog. See the [dialog examples](./catpaw-design-system.html#dialog-layout) and [editable field example](./catpaw-design-system.html#dialog-name-field).

The content picker can open a centered `.composer-add-dialog` to browse the full resource library or marketplace. Case details and “我的模版” each use their own dialog. The [content picker](#content-picker) itself stays anchored to its button.

### Icon

Use the [icon preview](./icon-preview.html) as the sole visual reference for outline UI icons. Select the icon that represents the action or object. Preserve its **24 × 24** outline and rounded strokes in both static `index.html` markup and dynamic `app.js` rendering. Keep keyline guides in the preview. Add any new icon meaning there before using it on the main page.

QR codes, brand avatars, colored file-type icons, and output thumbnails have their own visual treatments.

### Menu

An anchored menu floats above the page. Opening it preserves the page grid and task-row layout. Position it within the window and clear of the sidebar’s scroll clipping.

- **Appearance.** Menus use the active theme’s text and surface colors and the shared [menu radius](#radius). Choose padding and shadow for the variant.
- **Activation.** Expose the expanded state on the trigger. Clicking the trigger again, clicking outside, or pressing Escape dismisses the menu. A menu action must not also open the task underneath.
- **Feedback.** Make actions keyboard-focusable, give ordinary items a hover and focus background, and return focus appropriately when a menu or submenu closes. Identify destructive actions such as “删除” with both a label and an icon. Keep motion subtle and respect the system’s reduced-motion preference.

#### Content picker

Also called the **large panel**. Use it to browse, search, and select content or capabilities to add to the conversation. Rows can include icons, labels, descriptions, groups, and cascading submenus.

- **Size.** The main menu is about **230–232 px** wide. Submenus are about **200 or 300 px** wide depending on content. Standard rows have a **40 px** minimum height. Nested lists may be denser.
- **Surface.** Use a thin border, `--menu-large-shadow`, and `--menu-large-padding`, with local padding adjustments where the content needs them.
- **Placement.** Open above the composer’s plus button when possible. Submenus open to the right and flip to the left when space is tight.
- **Implementation.** In the “输入框添加信息” section of `app.js`, `renderAddMenu()` and `renderAddSubmenu()` build `.composer-add-menu` and `.composer-add-submenu`. `placeAddMenu()` and `placeAddSubmenu()` position them.

#### Compact action menu

The sidebar task’s “更多” menu defines the **small panel** for a short list of commands. The sidebar, conversation header, conversation artifact cards, workspace file tree, and Library upload, create, source-filter, and column-visibility menus share its visual styles. See the [menu examples](./catpaw-design-system.html#compact-action-menu) and [shared stylesheet](./catpaw-action-menu.css).

- **Surface.** Start at 144 px wide (`--menu-min-width`) with 4 px of padding on all sides (`--menu-small-padding`), a 12 px radius (`--menu-radius`), `--menu-bg`, and `--menu-shadow`. Allow width for longer labels and trailing details. The file-tree and conversation artifact menus start at 180 px.
- **Rows.** Use a minimum height of 32 px, 8 px side padding, and an 8 px hover radius. Pair a 14 px icon with a 12/22 px regular label (400) and an 8 px gap. Keep the same weight on hover and keyboard focus. Where actions form groups, use a 0.5 px divider inset 8 px from each row edge with 4 px clearance above and below. Place “删除” in the final group with its icon and label in `--ds-danger-6`.
- **Placement.** The sidebar menu opens 4 px below the trigger, aligned to its right edge. In Quick Access, “全部资料” and “设置显示列” each align to their own trigger’s right edge and open 8 px below the shared toolbar row. Flip upward or adjust horizontal alignment to fit the window.
- **Other applications.** Use this reference for Library file-row actions, workspace tab creation and file-preview actions, NoCode site-card actions, scheduled-task actions, and the PPT text toolbar’s “更多操作”. Library creation rows retain their file-type icons and right-aligned extensions.

#### Workspace creation menu

The plus button in the right workspace tab bar opens this menu to create file, browser, or terminal tabs. Content selected in the composer’s picker belongs to the conversation.

### Tab

Page-level text tabs (`.ds-tabs` in [catpaw-tabs.css](./catpaw-tabs.css), see [interactive Tab examples](./catpaw-design-system.html#tabs)) use clean typographic hierarchy without a bottom underline indicator and `24 px` sibling spacing (`16 px` on narrow screens). Unselected tabs use `--ds-text-4` (matching secondary category filters such as “生活服务”) and darken to `--ds-text-3` on hover; the selected tab uses `--ds-text-1` with `--weight-emphasis` (`500`). Provide two sizes: regular **15 / 26 px** (`32 px` height, `.ds-tabs`, used across Library’s Quick Access, My Outputs, and Team Spaces) and large **18 / 32 px** (`.ds-tabs.ds-tabs-lg`, used in Capability Market for capability types and resource sources). Modal tabs that sit on a full-width divider line (such as `.wecom-dialog-tabs`) retain their hairline border and bottom indicator separately.

### Toast

Global feedback toasts (`.ds-toast` in [catpaw-toast.css](./catpaw-toast.css), Figma `6808:789`, see [all Toast variants](./catpaw-design-system.html#global-toast)) use a **16 px** corner radius (`--toast-radius`), a **44 px** minimum height, and a **480 px** maximum width (`--toast-max-width`). Use `--ds-background-2` (`#ffffff` in light mode, `#252525` in dark mode) with a `0.8 px` `--ds-border-3` border and a `0 0 20px rgb(0 0 0 / 8%)` shadow. Apply **8 px** vertical padding and **16 px** left padding; set right padding to **16 px** without a close control, or **8 px** when a close button is shown.

- **Icon and message.** Pair an **18 × 18 px** leading status or object icon (success, error, warning, info/bell, offline, loading, archive, trash) with a **14 / 22 px** regular (`400`) message in `#181818` (`--ds-text-2` in dark mode) and an **8 px** gap. At 480 px, wrap the message while keeping action buttons unsplit, separated by a **16 px** gap. Inline links use `--ds-link-4` (`#0285ff`), switching to `--ds-link-5` (`#0070d9`) with an underline on hover.
- **Actions and close.** Action pills use an **8 px** radius, **2 × 8 px** padding (**24 px** height), and **13 / 20 px** medium (`500`) labels, spaced **8 px** apart. Primary toast actions use a `--ds-fill-2` (`#f2f2f2`) fill and `#181818` text (`--ds-fill-4` `#e5e5e5` on hover; **14 px** leading spinner and `--ds-text-4` `#737373` text while loading). Secondary actions sit on the left with a `0.6 px` `--ds-border-3` outline and `--ds-text-3` (`#505050`) text, adding a `--ds-fill-2` fill on hover. Leave **4 px** before the **24 × 24 px** circular close button (**14 px** icon, `--ds-fill-2` hover fill).
- **Duration.** Ephemeral feedback auto-dismisses after **3 s** without a close button (extendable to **5 s** for multi-line messages or inline links; pause on hover or focus). Actionable feedback stays for **8 s**, exposes a close trigger on hover or by default, and pauses its timer on hover, focus, or button loading; omit auto-dismiss when no fallback entry exists. Persistent status or global loading toasts do not auto-dismiss until resolved or manually closed.

### Inline banner

Contextual page banners (`.ds-inline-banner` in [library-page.css](./library-page.css), see [all Inline Banner variants](./catpaw-design-system.html#inline-banner)) sit inline in the page flow—placed on their own full-width row **16 px** below the tab bar and **8 px** above the table or list header rather than squeezed onto the tab row. Use a **40 px** minimum height, an **8 px** corner radius (`--radius-sm`), and **no outer border or shadow**. Apply `9px 12px 9px 14px` padding for plain text banners, or `8px 10px 8px 14px` when trailing **24 px** action or close controls are present so total height remains **40 px**.

- **Icon, text, and actions.** Pair a **16 × 16 px** leading icon with **14 / 22 px** regular (`400`) text and an **8 px** gap. Optional trailing action buttons are **linear/outline** controls (transparent fill with a **1 px** stroke mixed from the **6** ramp text color, gaining the **2** ramp light fill on hover; **24 px** height, **6 px** radius, `0 8px` padding, **12 / 20 px** medium `500`), and a **24 × 24 px** close button (**14 px** icon, **6 px** radius) sits at the right end with a **4 px** gap.
- **Design System palette mapping.** Map every variant strictly to `#colors` semantic tokens (`1` ramp background, `2` ramp action hover and close hover, `6` ramp text, leading icon, and action stroke — the icon always matches the text color): Neutral uses `--ds-background-3` (`#f9f9f9`), `--ds-text-3` (`#505050`), and `--ds-fill-4` (`#e5e5e5`); Info uses `--ds-link-1 / 2 / 4 / 6`; Warning uses `--ds-warning-1 / 2 / 4 / 6` (used for expired WeCom authorization in editable team spaces); Success uses `--ds-success-1 / 2 / 4 / 6`; Danger uses `--ds-danger-1 / 2 / 4 / 6`. Dark mode maps to `--ds-fill-3 / 4`, `--info-bg / --info-text`, `--warning-bg / --warning-text`, `--ds-primary-1 / 2`, and `Danger` dark mix tokens.

### Tooltip

Use `data-tooltip` for a short action or destination hint on hover and keyboard focus. In the headquarters Library, “管理” serves only as a tooltip trigger. Center “前往企业管理后台” horizontally beneath the button with an 8 px gap and use the same text for its accessible description. See the [tooltip example](./catpaw-design-system.html#tooltip) and [shared tooltip styles](./tooltip.css).

## Layout

The sidebar, summary, and right workspace operate independently. As the window narrows, reclaim space from the right first, then the left, to preserve room for reading and writing in the center. When the user explicitly opens a tool in a narrow window, it can occupy the main area.

Resizing a panel uses a two-stage gesture. Snap to the boundary on the first pass. Collapse the panel or enter full screen when the user crosses the boundary again. Use the thresholds and timing in the [panel interaction guide](./PANEL_INTERACTION_ANIMATIONS.md).

### Sidebar

The sidebar (`.sidebar` in `index.html`) contains capabilities, tasks, and folders.

- **Task row.** Show hierarchy on the left. Use the right side for a timestamp or a status such as running, new, or awaiting confirmation. Reserve space for hover actions so they can appear without displacing the status or shifting the row. A child agent shows progress within its parent task and is managed there.
- **Folder.** Use “文件夹” for the container that a task belongs to. “项目” and “空间” have different meanings.
- **Capabilities.** Present office, development, and design together in a flat list. Mutually exclusive scenario tabs were retired. If “智能掌柜” is available, it remains a separate product mode.

### Main area

The main area shows the home page (`.hero`) or the active conversation (`.conversation-page`). Both contain a [composer](#composer). Conversation turn markers help users revisit earlier turns. At the end of the scroll range, keep the latest turn and its outputs clearly visible.

In “烤棠总部资料库”, “开始上传” closes the file picker and opens a collapsible upload panel in the lower-right corner of the Library content area (`.library-upload-progress`, see [all upload progress states](./catpaw-design-system.html#upload-progress)). Use a 420 px panel with 16 px edge insets and a 384 px maximum height on desktop, keeping the header and summary strip fixed while longer file queues scroll inside `.upload-progress-files`. On small screens, fit the available width and clear the theme controls. Autonomous file uploads and WeCom document imports share unified “上传” panel copy (titles carry no counts: `上传中` while active with `全部取消上传` in the summary strip, plus a per-row hover 28 × 28 px rounded-square (6 px radius) `×` button with a left `取消上传` tooltip to cancel individual active rows; when the queue settles, the title reads `全部上传成功` when no task failed and at least one task was uploaded, `上传完成` when every task was skipped, or `上传失败` when any task failed—skipped items are not counted as failures. Every summary strip uses the same `已上传 S/N 个任务，共 X KB` format, where `S` is the uploaded task count, `N` is the queue total task count, and the byte total is omitted when zero). For local and cloud file uploads, show `已上传 S/N 个任务，共 X KB` over a green progress strip and bytes transferred and a percentage for each active file; after saving, show `全部上传成功` with `已上传 N/N 个任务，共 X KB` over a full green progress strip, or `上传失败` with the `已上传 S/N 个任务，共 X KB` summary, a summary `全部重试` action, and a per-row `重试` text button (same transparent text-button style as `全部取消上传`, never a filled pill) if saving failed. For WeCom document uploads (`data-mode="wecom"`), omit transfer speed, percentage rings, and per-file byte counts while active: show `已上传 S/N 个任务，共 X KB` over an indeterminate progress strip, and because these imports have no measurable progress, keep only the row currently being processed spinning (`正在上传…`, same 20 px diameter and 3 px stroke as the local progress ring) while waiting rows carry the lightweight text `排队中` with no spinner; then show `全部上传成功` when no task failed and at least one task was uploaded, `上传完成` when every task was skipped, or `上传失败` when any task failed, with the same `已上传 S/N 个任务，共 X KB` summary over a full green strip when no task failed, omitting trailing status on succeeded (`上传完成`), skipped, and failed rows while graying out skipped rows alongside explicit skip reasons (`已跳过，…`) and showing explicit failure reasons in red (`上传失败，…`) with a trailing `重试` text button styled like `全部取消上传`; when a WeCom or mixed queue settles with failures, keep the summary-strip action visible as `全部重试` (row-level buttons stay `重试`) to retry all failed tasks. Starting a local or cloud upload during an active WeCom upload—or starting a WeCom upload during an active file upload—appends the new tasks into the same active panel (`data-mode="mixed"`), keeping the unified `上传中` title while preserving each row's own byte-percentage or indeterminate-spinner treatment until all tasks settle into the same `全部上传成功` / `上传失败` title, `已上传 S/N 个任务，共 X KB` summary strip, and `全部重试` action when any task failed. Selecting a completed filename locates it in the target Library space or folder. 

Library file lists expose a 14 × 14 px checkbox to the left of the file icon on row hover or keyboard focus. An unchecked checkbox has a transparent fill. The 32 px gutter to the left of the first cell participates in row and header hover, including when the pointer enters directly from outside the table. Hovering the table header exposes “选择当前列表全部资料”. Selecting any row keeps all checkboxes visible, and the header shows a mixed state for partial selection. Selection replaces the filters with “已选择 N 项”, “下载”, “移动到”, and “删除”. The count clears selection. Select-all covers the current filtered list, and changing the view or filters clears selection. Batch moves include folder descendants and save together. Batch deletion asks for confirmation and offers undo. Read-only team files disable move and delete. Download stays enabled whenever the list has a selection. Selected folders include their non-deleted descendant files, and duplicate files are downloaded once. Empty folders and unavailable demo originals show feedback when activated.

“移动到” uses a lightweight centered folder-browser dialog, 460 px wide (growing naturally with folder rows up to 460 px tall), with a title, close control, clickable breadcrumbs, and compact 14 / 22 px scrollable folder rows with 18 px folder icons. Start in the first selected file's current directory. “全部资料” returns to the available writable spaces. Selecting a folder opens it, and the footer stays visible with “取消” and “移动到此处”. Disable confirmation at the shared current location or the space overview. Exclude selected folders and their descendants from destination navigation.

“快速访问”, “我的产物”, and “我的资料” share a filename column width of `clamp(220px, 30cqi, 400px)`, measured against the Library content pane. Their visible metadata columns divide the remaining table width equally after reserving the filename and action columns. Keep the action column at 44 px, or 92 px for cloud outputs. Use an 740 px minimum table width with horizontal scrolling in narrow panes so hiding columns or switching views preserves the shared filename width.

### Conversation area

At the end of a completed conversation, leave at least 48 CSS px between the bottom of the final reply’s action row (including points and timestamp) and the top border of the composer. Preserve this clearance when the thread scrolls and on narrow screens. See the [conversation area entry](./catpaw-design-system.html#conversation-area).

Show the team recruitment disclosure immediately after the opening plan, before the first lookup. Use the team’s avatar with a 4 px corner radius. Expanding it keeps the header at its current viewport position and reveals the participating members in one horizontal row with a 4 px top margin. Allow the row to scroll horizontally when space is limited. Each finished member opens its execution details. While recruited experts work, show the subagent progress control above the composer with the active experts’ portraits and count. Expanding it shows each expert’s task and progress with 8 px horizontal list padding. Use weight 500 for expert and subagent names in their progress lists. Selecting an expert opens their execution details. On completion, remove the progress indicator and retain the results and points. After the feedback buttons, show the timestamp, a vertical divider, the outlined points icon (Figma 995:699) followed by the two-decimal amount, and the model used. Keep the points unit and breakdown action in the button’s accessible name. Display “Auto” as the demo model. All three text items use the 14 px body token at all widths. In points lists, use muted “专家”, “子智能体”, and “对话” section headings for the participants present at each level. Show the main conversation’s own charge as “主对话”. Follow Figma node 6614:16529 for the points popover. Use a 200 px panel capped to the viewport minus 16 px. Use 14 px regular-weight item rows and amounts, 12 px regular-weight section headings at every level, a regular-weight total label, and a medium-weight total amount. Use 8 px vertical and 4 px horizontal padding, 28 px rows, and 12 px gaps between top-level groups. Place a 0.5 px divider between adjacent top-level groups, spanning the full inner width of the popover and positioned 4 px below the preceding group and 8 px above the next group, measured to the top of the divider. Use the same full-width divider above the total. Display top-level participant amounts in the secondary text color (#737373). Keep indented guide lines inset 4 px from both the top and bottom of their child container, and muted child amounts. Align the total label with the left edge of the item labels and its amount with the right edge of the item amounts. Give the total row no top padding. Branches start collapsed. Expanding or collapsing a branch animates its height and rotates the chevron beside its name over 180 ms. Reduced motion switches states immediately. A parent subtotal includes its own charge and all descendants. Keep experts delegated by the team inside the team branch and show each participant once. Match the reference content exactly for the initial team round. The team subtotal is 9.88, with “选址规划专家” 2.96, “竞争格局专家” 3.46 including “竞品数据核对” 0.70, “客群研究专家” 1.55, and “开店选址评估” 1.91 in that order. Top-level subagents are “图表核对” 0.50 and “网站设计” 10.45. “主对话” is 1.87 and the total is 22.70.

Use the same 8 px vertical gap between adjacent execution paragraphs and tool rows, including two consecutive tool calls. Once execution finishes, group the opening plan, interim narration, expert and subagent activity, and tool records under one initially collapsed “已处理” disclosure. Keep the final answer, artifacts, and feedback row below it.

All artifact cards use a 0 px row gap between the filename and its metadata. Apply this to single, grouped, and versioned cards, the component catalog, and embedded artifact examples at all viewport widths.

The “招募专家/专家团” card offers two teams, “商圈选址专家团” and “市场调研专家团”, followed by the individual “经营分析专家”. Selecting any option starts the round immediately. Show the selected name and portrait in the conversation and recruitment record, and use the same name in the points breakdown. Use a single-cat portrait for the individual expert. Set each option name to weight 500 and leave 4 px before its subtitle. Start the subtitle with “匹配度” and the sample percentage, followed by a vertical divider and the description.

Place the close icon at the right end of the recruitment card header. Right-align the 20-second countdown and “跳过” button together in the footer. Use the shared extra-small ghost icon button for close and the standard 32 px `.ds-button` for “跳过”. Closing, skipping, or letting the countdown expire continues with the current configuration. Return keyboard focus to the conversation input after a manual dismissal.

The floating prototype controls have a “交互演示” header and a right-aligned minimize icon. Collapse to the theme switch's width, 44 px on desktop and 78 px in the compact horizontal layout. The remaining icon expands the panel. Preserve the current playback and pause state while toggling the panel. Support keyboard activation and expose the expanded state with `aria-expanded`.

The expert-team demo controls include “暂停演示” and “继续演示”. Pausing freezes the recruitment countdown, text and tool animations, and automatic phase transitions. Resuming continues the remaining countdown and the current text position. While paused, disable the previous/next step buttons and text replay. Selecting a team, closing the card, or skipping recruitment starts the next phase. Disable pause once the reply has completed.

Present the turn in reading order. Place a tool call immediately after the assistant text that explains it, and put its finding before the next action. Use expandable rows for file and analysis tools, delegated subagent tasks, and experts or team members. Animate active work in place and support reduced motion. A confirmation about a proposed operation stays in the reply with its scope and choices. A question that needs user input occupies the composer until the user submits or skips it. Preserve the decision in the result. The conversation area entry demonstrates these stages with tabs and a replayable tool sequence.

The “需求问答” and “对话问答卡” examples include expert-team selection and the exception conversation “异常：准备下周上线的双人套餐”. The latter uses the demo’s four-step questionnaire: a required goal with preset or custom answers, optional dish requirements, an optional validated price range, and an editable review before confirmation. Closing and reopening the card preserves the draft.

In the design system’s “研发模式”, label the vertical edge-to-edge gap between adjacent paragraphs and tool calls in CSS pixels. Measure the rendered blocks as the conversation streams, wraps or expands.

In the Sanlitun example, reveal Chinese characters and English words from left to right, continuing at the next natural line break for the current text width. Keep inline emphasis, links and emoji intact. Show the associated tool after the last character or word settles and update its running label in place when the result arrives. The demo and the conversation specimen use only “逐字上浮”. Display its name as a fixed status label. Remove the fade option and animation selector. The expert-team demo opens with the request already sent and the sidebar showing the standard “待确认” badge until the recommendation is accepted or skipped. The four steps are team selection, execution, a streaming summary, and the finished reply with reports and points. Reduced motion presents the text immediately and preserves tool state changes.

### Summary

The summary (“摘要”, `.summary-popover`) gathers the current task’s outputs and recently opened items for a quick check of the results. The [workspace](#workspace) provides the full file tree and tools.

### Workspace

The right workspace (“工具”, `.workbench`) provides the full file tree, preview and editing, browser, and terminal on demand. Users can drag the file workspace to resize it or view a file full screen.

PPT annotation editing follows the first NoCode work's preview flow. The header uses the shared “批注” button and pointer icon. While annotation mode is active, clicking slide text opens inline editing and the compact comment bar; clicking another slide element opens the same bar with its supported properties. Dragging selects a screenshot region with circle, rectangle, line, arrow, and pen tools and a color palette. Text and property edits update the slide, thumbnail, and undo history in the current session. Show only properties supported by the selected slide element. Comments and drawings remain in the owning conversation's numbered annotation draft until sent. The draft details support locating, editing, and deleting annotations; reopening a region preserves its drawing and selected color. Markers belong to the original slide identity and appear only on that slide.

## Design token

Use shared tokens from `styles.css` across pages. When a new semantic role is needed, define its light and dark theme mappings before using it in a component. Reserve one-off values for intentional optical corrections or special content within an output.

### Color

Use semantic colors directly for new UI. The `--ds-background-*`, `--ds-fill-*`, `--ds-text-*`, `--ds-border-*`, and `--ds-primary-*` families map to the corresponding Figma roles in both themes. User message bubbles (`.message-bubble`) pair `--ds-primary-1` as the background with `--ds-primary-7` (`#00521f` in light mode, `#dff7e6` in dark mode) for the foreground text. Legacy aliases such as `--gray-*`, `--text-*`, and `--brand-green` already use these tokens. Reserve custom colors for exceptional states and output content. When changing themes, preserve a file’s original appearance in its preview wherever possible. See the Figma [semantic colors](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=79-11345) and [palette](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=81-11369).

### Typography

| Role | Font size / line height (px) | Weight |
| --- | --- | --- |
| Heading | 22/32 or 18/28 | Medium (500) |
| Body | 15/26, 14/22, 12/20, or 10/18 | Regular (400) |

Use 400 for regular interface text and 500 for emphasis, including headings, selected tabs, and expert names. Cap interface text at 500 across themes and viewport sizes. Use the same sizes for Chinese, English, and numerals. Use body-level type for navigation, tasks, buttons, and filenames. Give descriptions and timestamps less emphasis and the page title more. Use SF Pro and PingFang on macOS, Segoe UI and Microsoft YaHei on Windows, and SF Mono or Consolas for code. Shared sizes and line heights map to `--type-*` and `--line-*`. See the [Figma type scale](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=79-11180).

### Spacing

Use a **4 px** spacing rhythm and the `--space-1` through `--space-6` scale. Floating menus use the corresponding `--menu-*` padding token for each variant.

Full desktop page headers use a 52 px top inset (`--page-toolbar-inset`) and share a 48 px horizontal gutter (`--page-content-inset`) with their content. Apply these tokens to the Library, Scheduled Tasks, NoCode, and capability marketplace. Keep each page's compact-screen overrides for narrower windows, and align its header and content gutters at every breakpoint.

The capability marketplace uses a 44 px top inset and 40 px horizontal gutters on desktop through its local catalog tokens. Its toolbar and scroll content share those gutters. At viewport widths of 1050 px and below, use the existing 24 px top inset and 20 px gutters. At 760 px and below, use 20 px top and 16 px gutters. The NoCode page title uses the 18 px title token.

### Radius

Choose from `--radius-*` by role, including `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-panel`, and `--radius-window`. Floating menus use `--menu-radius`, mapped to `--radius-md` at **12 px**.

### Shadow

Use `--menu-large-shadow` for the content picker and `--menu-shadow` for the compact action menu. Both follow the active theme.
