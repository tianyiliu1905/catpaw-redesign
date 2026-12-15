# CatPaw Desktop Design Dictionary

Use this dictionary for the controls, screen regions, and design tokens in the desktop demo. The demo can simulate tasks, AI replies, file paths, a browser, and a terminal. Describe a connection to a service, disk, or system application only when the implementation provides it. See the [README](./README.md) to run the demo.

| Category | Entries |
| --- | --- |
| [Component](#component) | [Button](#button) · [Checkbox](#checkbox) · [Composer](#composer) · [Dialog](#dialog) · [Icon](#icon) · [Menu](#menu) · [Toast](#toast) · [Tooltip](#tooltip) |
| [Layout](#layout) | [Sidebar](#sidebar) · [Main area](#main-area) · [Summary](#summary) · [Workspace](#workspace) |
| [Design token](#design-token) | [Color](#color) · [Typography](#typography) · [Spacing](#spacing) · [Radius](#radius) · [Shadow](#shadow) |

## Component

### Button

- **Button label weight.** Use `--weight-button` (450) across button sizes, variants, and interaction states, except for [Toast](#toast) actions (500). Inside a [compact action menu](#compact-action-menu), command labels use the regular menu weight (400).
- **Primary button.** Use `.catpaw-primary-regular` or `.catpaw-primary-small` for the corresponding design-system button. Both variants share their hover fill and keyboard focus outline. See the [button styles](./catpaw-primary-button.css) and [button examples](./catpaw-design-system.html#buttons).
- **32 px primary button.** The Library toolbar’s “＋ 创建” is the reference for a primary action with a leading icon. Use `.catpaw-primary-regular.catpaw-toolbar-create` with a fixed 32 px height, 8 px corner radius and no border. Center a 16 px icon and a 14 px label (22 px line height, weight 450) with a 4 px gap. Apply 12 px of padding on the icon side and 16 px on the label side. Use `--ds-fill-10` and `--ds-text-7` for the surface and foreground, and `--ds-fill-8` on hover. See the [32 px reference button](./catpaw-design-system.html#primary-button-32).
- **Plus button.** In either composer, “添加信息” (`.composer-add-trigger`) opens the [content picker](#content-picker). In the workspace tab bar, “＋ 新建工作区” opens the [workspace creation menu](#workspace-creation-menu).
- **Task actions button.** The current sidebar ellipsis (`.row-act[data-act="task-more"]`) opens the [compact action menu](#compact-action-menu). The intended trigger for a future task-row design is a triangle. A request for the compact menu refers to its appearance and behavior. Move the trigger only when requested, updating its accessible label and keyboard handling together. In `app.js`, `attachTaskActions()` creates the ellipsis and `handleRowAct()` handles activation.
- **Disclosure button.** Within the conversation, `.conversation-subagent-toggle` expands the initially collapsed list of child agents. See `renderConversationSubagents()` in `app.js`.

### Checkbox

In “上传文件（模拟）”, use a 16 × 16 px checkbox with a 4 px corner radius (`--checkbox-radius`) and a 1 px border. Clicking the file label or pressing Space on the focused checkbox toggles that file’s selection. See the [interactive checkbox example](./catpaw-design-system.html#checkbox) and [shared checkbox styles](./catpaw-checkbox.css).

### Composer

The home and conversation composers reserve at least two lines and grow when the input exceeds that space. On the home page, two levels of prompt suggestions and a set of examples help users start a task. Suggestions can fill the composer with editable text. Inside a task, the composer stays at the bottom while the conversation scrolls.

### History message editing (V1)

- Only sent user messages expose “编辑” beside Copy on hover or keyboard focus. Reuse the 24-grid `write` pencil in `icon-preview.html`, also used by task Rename.
- Edit in place, anchored at the original message's top and right edge, at `min(520px, 82%)`. Keep the width stable while typing. Use existing composer tokens and Design System outline/primary buttons. The text area starts at 3 body lines and grows to 10 before scrolling internally.
- Keep attachments, citations, skills and other message context; this editor changes text only. Preserve the bottom composer's independent draft. Preserve explicit newlines in sent text.
- Keep “发送后将从此处重新开始，后续对话无法恢复” and the existing info icon on the left of the same footer row as Cancel/Send. Retain the full impact explanation in the info tooltip and textarea accessible description: “发送后将从此处重新开始对话，当前消息之后的对话记录将被移除，暂无法恢复。已有文件和产物不会回滚。” On narrow panes, wrap the hint inside its column; keep both actions together on the right.
- Send replaces that user message, removes its old reply and all later conversation records, and shows an explicit local-demo receipt. Do not append the edited message at the end, replay later instructions, change files, or restore artifact versions. Switching away and back must keep the edited history.
- Cancel/Escape restores the unchanged message. Clicking outside closes an unchanged editor and leaves the click available to the page. If the draft differs from the original, block the outside click and leave editing open. Switching conversations programmatically also cancels. Enter inserts a newline; Ctrl/Command+Enter sends, respecting Chinese IME composition. Disable Send while unchanged, or empty without retained attachments/citations.
- While a task is executing, waiting for user confirmation, running background work, or has pending queued messages, hide the edit entry entirely without a restriction tooltip or feedback. Restore the normal entry when the conversation is available. Recheck availability before opening or sending an edit.
- History and the message payload registry remain in memory, consistent with the existing demo. Refreshing reloads preset data; the editor adds no persistence, version history or recovery. Conversation Fork is documented separately below.

### Conversation Fork (V1)

- Offer More after Copy/Like/Dislike on completed assistant replies, including history. Reuse message-action states, sidebar compact menus, the ellipsis, and `icon-preview.html`'s `branch` outline.
- “分支到新对话” immediately opens a new conversation titled “分支 - 来源对话名称”. The new title can be renamed independently. Copy history through the selected reply, give messages/replies independent IDs, retain attachments/citations/artifact associations/completed tools, and do not replay tools or inherit background work, queues or drafts. Files remain shared demo resources; no file rollback or environment isolation.
- Append a persistent source divider with the branch icon, secondary “接续自”, a blue source-name link and horizontal rules. Scroll to the inherited history's end and focus the empty composer without generating. Repeated and nested forks are allowed; inherited dividers remain.
- Source links have no underline at rest. On hover, underline in the same blue as the title. Active sources open and locate the original reply if it still exists. Archived sources show “原对话已归档” with “取消归档并打开”. Trashed sources show “原对话已移入回收站” with an inline link to the session's recycle bin and “恢复并打开”. Both action toasts offer Close and last 6 seconds. Permanently deleted sources retain their title and show “原对话已删除，无法打开” for 3 seconds. Archive and recycle bin state follows the Demo's session-based conversation storage.
- Editing inherited user messages follows existing truncation, preserving affected source dividers between retained history and the new simulated reply. New messages, editing and feedback in either conversation do not change the other's records.
- Branches use the demo's existing in-memory lifetime and reset on reload.

### Dialog

Single-line name fields use an 8 px corner radius (`--radius-sm`) and 10 px of inline padding on each side. The Library creation dialog uses 8 px of vertical padding. See the [editable example](./catpaw-design-system.html#dialog-name-field).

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
- **Rows.** Use a minimum height of 32 px, 8 px side padding, and an 8 px hover radius. Pair a 14 px icon with a 12/22 px regular label (400) and an 8 px gap. Keep the same weight on hover and keyboard focus. Where actions form groups, use a 0.5 px divider inset 8 px from each row edge. Place “删除” in the final group with its icon and label in `--ds-danger-6`.
- **Placement.** The sidebar menu opens 4 px below the trigger, aligned to its right edge. In Quick Access, “全部空间” and “设置显示列” each align to their own trigger’s right edge and open 8 px below the shared toolbar row. Flip upward or adjust horizontal alignment to fit the window.
- **Other applications.** Use this reference for Library file-row actions, workspace tab creation and file-preview actions, NoCode site-card actions, scheduled-task actions, and the PPT text toolbar’s “更多操作”. Library creation rows retain their file-type icons and right-aligned extensions.

#### Workspace creation menu

The plus button in the right workspace tab bar opens this menu to create file, browser, or terminal tabs. Content selected in the composer’s picker belongs to the conversation.

### Toast

Use the [shared controller](./catpaw-toast.js), [Toast styles](./catpaw-toast.css) and [interactive examples](./catpaw-design-system.html#notification-toast). Source: [Toast V3 · R16](https://www.figma.com/design/iT5w4fnHjaALBrnrXUleWn/?node-id=257-7280). Keep form errors beside the field.

- On every page, position the stack 20 px below the top of the app window (`--toast-inset`) and center it horizontally across the entire app window. Stack additional notices downward. Show up to three items, newest at the top, with the rest queued in arrival order. Start timers on display. Update the same task in place.
- Timed notices without a business action use 3 seconds, including inline links and multiline errors. Action notices use 6 seconds. Hover, focus and opening details leave the countdown running. Multiline errors may offer manual dismissal with `close: true`.
- Loading and ongoing system status follow the actual operation. Offline status stays visible without Close until resolved. While an action is submitting, suspend expiry until its result is available.
- Fit content up to 480 px. Use a 46 px minimum height, 16 px radius, 8 px vertical padding and 16 px left padding. Right padding is 8 px with Close and 16 px without it. Retain the 0.8 px inside stroke in `--ds-border-3`. Use card surface `--ds-background-2` and `--toast-shadow` (0 0 20 px, black at 8%). Align children vertically at center. Keep 8 px between status and copy, 16 px before actions, 8 px between action buttons, and 4 px between the actions and Close.
- Use 14/22 px body text at 400 in `--toast-text`. Light mode links use `--ds-link-4`, `--ds-link-5` on hover with a same-color underline, and `--ds-link-6` when pressed. Wrap copy first, normally within two lines, exceptionally three. Move excess text to Details. Never shrink icons or wrap action labels.
- Use [library icons](./icon-preview.html#toast-icons) at 18 px, 14 px for button loading and close. Close target is 28 px. Use 30 px-high buttons with a 12 px radius, 12 px horizontal padding and weight 500. Filled actions use the secondary gray fill and its hover state. Outlined actions use a 0.6 px inset stroke in `--ds-border-3` and the selected fill on hover. Disable a submitting action and show its loading label while pending. Use the shared `--ds-spinner-duration` (1.2 seconds per revolution, linear) for all continuous loading spinners, including retry buttons and status icons. Respect reduced motion.
- Show the clipboard result for “复制工作目录” and “复制会话 ID” from both the conversation title and any sidebar row, including inactive conversations. After confirmed conversation deletion, show “已移入回收站” with a “回收站” link, a “恢复” action and Close. Restore the original row and conversation without switching views. The recycle link opens the conversation recycle bin for conversation deletion. Other demo modules keep their own restore callbacks. Diagnostics read the current retry history. The catalog uses sample data for archive, failure and sync states.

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

In “烤棠总部资料库”, “开始上传” closes the file picker and opens a collapsible upload panel in the lower-right corner of the Library content area. Use a 420 px panel with 16 px edge insets on desktop. On small screens, fit the available width and clear the theme controls. Show the completed file count in the header, transfer speed over a green progress strip, and bytes transferred and a percentage for each active file. After the files are saved, show “全部上传成功”, the task count and total size. Selecting a completed filename locates it in the headquarters file list.

Library file lists expose a 14 × 14 px checkbox to the left of the file icon on row hover or keyboard focus. An unchecked checkbox has a transparent fill. The 32 px gutter to the left of the first cell participates in row and header hover, including when the pointer enters directly from outside the table. Hovering the table header exposes “选择当前列表全部资料”. Selecting any row keeps all checkboxes visible, and the header shows a mixed state for partial selection. Selection replaces the filters with “已选择 N 项”, “下载”, “移动到”, and “删除”. The count clears selection. Select-all covers the current filtered list, and changing the view or filters clears selection. Batch moves include folder descendants and save together. Batch deletion asks for confirmation and offers undo. Read-only team files disable move and delete. Download stays enabled whenever the list has a selection. Selected folders include their non-deleted descendant files, and duplicate files are downloaded once. Empty folders and unavailable demo originals show feedback when activated.

“移动到” uses a centered folder-browser dialog, up to 560 × 520 px, with a title, close control, clickable breadcrumbs, and scrollable folder rows. Start in the first selected file's current directory. “全部空间” returns to the available writable spaces. Selecting a folder opens it, and the footer stays visible with “取消” and “移动到此处”. Disable confirmation at the shared current location or the space overview. Exclude selected folders and their descendants from destination navigation.

“快速访问”, “我的产物”, and “个人空间” share a filename column width of `clamp(220px, 30cqi, 400px)`, measured against the Library content pane. Their visible metadata columns divide the remaining table width equally after reserving the filename and action columns. Keep the action column at 44 px, or 92 px for cloud outputs. Use a 740 px minimum table width with horizontal scrolling in narrow panes so hiding columns or switching views preserves the shared filename width.

### Summary

The summary (“摘要”, `.summary-popover`) gathers the current task’s outputs and recently opened items for a quick check of the results. The [workspace](#workspace) provides the full file tree and tools.

### Workspace

The right workspace (“工具”, `.workbench`) provides the full file tree, preview and editing, browser, and terminal on demand. Users can drag the file workspace to resize it or view a file full screen.

## Design token

Use shared tokens from `styles.css` across pages. When a new semantic role is needed, define its light and dark theme mappings before using it in a component. Reserve one-off values for intentional optical corrections or special content within an output.

### Color

Use semantic colors directly for new UI. The `--ds-background-*`, `--ds-fill-*`, `--ds-text-*`, `--ds-border-*`, and `--ds-primary-*` families map to the corresponding Figma roles in both themes. Legacy aliases such as `--gray-*`, `--text-*`, and `--brand-green` already use these tokens. Reserve custom colors for exceptional states and output content. When changing themes, preserve a file’s original appearance in its preview wherever possible. See the Figma [semantic colors](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=79-11345) and [palette](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=81-11369).

### Typography

| Role | Font size / line height (px) | Weight |
| --- | --- | --- |
| Heading | 22/32 or 18/28 | Semibold |
| Body | 15/26, 14/22, 12/20, or 10/18 | Regular or medium |

Use the same sizes for Chinese, English, and numerals. Use body-level type for navigation, tasks, buttons, and filenames. Give descriptions and timestamps less emphasis and the page title more. Use SF Pro and PingFang on macOS, Segoe UI and Microsoft YaHei on Windows, and SF Mono or Consolas for code. Shared sizes and line heights map to `--type-*` and `--line-*`. See the [Figma type scale](https://www.figma.com/design/wojWSXcThx3qAUL2NX6VSa/Catpaw-Design-System?node-id=79-11180).

### Spacing

Use a **4 px** spacing rhythm and the `--space-1` through `--space-6` scale. Floating menus use the corresponding `--menu-*` padding token for each variant.

Full desktop page headers use a 52 px top inset (`--page-toolbar-inset`) and share a 48 px horizontal gutter (`--page-content-inset`) with their content. Apply these tokens to the Library, Scheduled Tasks, NoCode, and capability marketplace. Keep each page's compact-screen overrides for narrower windows, and align its header and content gutters at every breakpoint.

### Radius

Choose from `--radius-*` by role, including `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-panel`, and `--radius-window`. Floating menus use `--menu-radius`, mapped to `--radius-md` at **12 px**.

### Shadow

Use `--menu-large-shadow` for the content picker and `--menu-shadow` for the compact action menu. Both follow the active theme. Toasts use their own `--toast-shadow` from Toast V3.
