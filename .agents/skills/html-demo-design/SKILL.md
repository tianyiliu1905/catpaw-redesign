---
name: html-demo-design
description: Use by default when creating or revising a user-facing HTML demo, interactive prototype, mockup, or visible demo component, including small visual changes. Do not use for slide layout when the primary deliverable is a PPT or HTML slide deck; use for the web UI itself if a demo is embedded in slides.
---

# HTML Demo Design

Start with the user’s brief and the project’s existing components, tokens, type, and grid. Where the project has a `design.md` dictionary, look up the relevant entries. Keep workflow guidance here. The measurements below are starting points for projects without an established pattern.

## CatPaw Design System

When working on CatPaw, use the **CatPaw Design System** for both tokens and components before falling back to the generic defaults below:

- **Reference & catalog:** Check `catpaw-design-system.html` (interactive component and token catalog) and `design.md` (component, layout, and token dictionary).
- **Tokens:** Reuse the shared tokens in `styles.css` (`--ds-background-*`, `--ds-fill-*`, `--ds-text-*`, `--ds-border-*`, `--ds-primary-*`, `--type-*`, `--line-*`, `--weight-*`, `--space-*`, `--radius-*`, and shadow tokens) across light and dark themes.
- **Components:** Reuse the shared component modules (`catpaw-primary-button.css`, `catpaw-checkbox.css`, `catpaw-action-menu.css`, `catpaw-tabs.css`, `catpaw-toast.css` / `catpaw-toast.js`, `tooltip.css`, `clarification-demo.css`) rather than rebuilding them. Ignore `icon-preview.html` and do not use it going forward.

## New page

1. **Choose a direction.** Draft a short plan before coding. Name the audience, their main task, and what they should notice first. Describe the layout, type roles, and key colors using the project’s existing design language. A quick wireframe helps when the layout is the decision.
2. **Review the plan against the brief.** Walk through the main task using the planned layout. Check that every explicit requirement and reference has a place. Revise any choice that gets in the way, then build the revised plan.
3. **Review the page in the browser.** Open the page at desktop and narrow widths where supported. Inspect a screenshot for hierarchy and wrapping, then try the main action with pointer and keyboard. For an embedded demo, inspect it at its display size. Fix what you see.

## Local edit

Find the control the user pointed to, or the closest equivalent in the project. Identify the exact property and state to match. Reuse the control or its tokens, make the edit, then put both controls into the requested state in the browser and compare them. For example, hover the download and ellipsis buttons in turn and compare their fills. If the request is about equal insets, measure from the row’s inner edges to the visible hover background. When the requested state matches, the edit is done.

## Design feedback

Make a call and give the concrete reason in plain language. “Use regular weight here. The gray fill already shows which row is selected.” For a reversible choice, try it in the demo and judge the result. Keep feedback relaxed and specific. Skip preemptive disclaimers, imagined objections, and lists of unlikely edge cases.

## Color

Use the project's grayscale tokens for text, surfaces, borders, hover, and selection. Reserve color for an established product meaning, such as a warning, or an explicit brand treatment.

## Set spacing by relationship

When the top-left element of a card or list row is text, start with 2–4px less vertical padding than horizontal padding (for example, 8px top and bottom, 12px on each side). This also applies to text-led rows with a trailing chevron. When an icon, radio, button, or other graphic leads, set the insets by its visual alignment and hit target.

**Align visible content.** Give the header and list content the same side insets. In a search panel, line up the first label or leading icon with the heading above, and the right edge of “今天” with the right edge of the header content. Use row padding to let the hover background extend a little on both sides. Keep equal gaps to the panel edges and keep the content still on hover.

**Space around a list.** When a divider above a list and a divider beside it frame the same group, use one spacing token for both gaps. Measure from each divider to the nearest row’s outer edge. Set the row’s internal padding separately.

- **Within a group:** 4–8px for icon + label or title + metadata; 8–12px between related rows. **Around a group:** 12–16px card/control padding, 12–24px page gutters, 24–32px before a new section for a typical product prototype. The gap between groups should normally read larger than a gap within either group.
- **Editorial or portfolio:** let the content grid and reading order set the spacing; start at 16–24px for narrow gutters, 24–40px for wide gutters, and 32–64px between sections. Use larger pauses where the narrative changes; don't turn every paragraph or image into a card.
- **Dense B-end:** try 4–8px within a row, 8–12px cell or compact-control padding, and 16–24px between groups. Save space where users scan repeated data, not by shrinking the main text or making neighboring actions hard to distinguish. Use the product's existing density settings when available.

Set repeated values with role-based CSS variables and use layout `gap` for sibling spacing. On narrow screens, reduce section gaps and gutters first, then wrap or stack controls without breaking their associations. Check long labels and real content before adding a breakpoint or an ellipsis. Judge a scaled mockup at the size it will actually be shown.

## Pair icons and text by role

**Desktop (PC) default for icons paired with text.** Size the icon 2px larger than the text font size. Use a 4px gap for icons and a 2px gap for arrows and chevrons. For example, pair 14px text with a 16px icon. Apply these defaults to desktop label–icon pairs, including labeled buttons and select triggers, unless the project defines a more specific pattern. The general spacing examples elsewhere in this skill apply in other contexts.

| Role | Icon | Text / line height | Gap |
| --- | ---: | ---: | ---: |
| Metadata or inline indicator | 14–16px | 14 / 20px | 4px |
| Labeled button or secondary action | 16–20px | 14–16 / 20–24px | 6px |
| Primary navigation or search | 20–24px | 16–18 / 24–28px | 6–8px |

Compare glyphs at real size: use one icon family and compatible stroke weights; optically center a glyph with the label rather than trusting its SVG box. Icon-only controls can use a 16–24px glyph in a separate, typically 44–48px touch target. Give the button an accessible name and visible focus, even when the icon is obvious. If adding space for touch would break a dense layout, reflow the controls on narrow screens instead of scaling the whole UI down.

## Style controls without replacing their behavior

For scrollable panels, show a slim, rounded scrollbar thumb during actual scrolling and hide it shortly after scrolling stops. Keep the track transparent in both states and preserve the content width when the thumb appears.

- Use the project's controls when they're available. Otherwise style native `button`, `input`, and `select` elements to match the page's type, surface, border, radius, and states; don't let an unintentional browser-default control stand out. Preserve the element, label, keyboard behavior, and form submission.
- **Text-field focus.** Do not add a focus border, darkened stroke, or focus ring (`:focus` / `:focus-within`) to text inputs, search boxes, or textareas. Keep the resting border width and color unchanged when focused and suppress the browser’s default focus ring (`outline: none`). Do not auto-focus a search box or input when a dialog opens unless explicitly requested (such as an inline rename field).
- **Select trigger:** Give the label side 2px more outer padding than the chevron side as a starting point (14px label edge / 12px chevron edge). Use a 16px chevron, vertically centered, with 8px of clearance from text. When the chevron is overlaid, reserve 36px at the end (16px icon + 8px gap + 12px edge); when it is in flex flow, set the gap and edge padding without reserving the icon width again. Use logical directions for RTL. Keep the chevron decorative and pointer-transparent, the full trigger clickable, and only one arrow visible. For rounded native selects, check the rendered arrow-to-border gap in the target browser. Padding on the select may leave the browser-drawn arrow flush against the edge. If it does, use `appearance: none` on the native select, position one pointer-transparent chevron at the intended logical inset, and reserve room for it in the text padding. Keep the native select interactive.
- **Expanded select:** Style the open panel as well as the closed trigger. Match the project's panel radius, padding, surface and border; give option rows consistent padding and distinct hover, selected, and keyboard-focus states. A CSS-restyled native trigger is not sufficient if its open menu remains an OS-default rectangle or blue highlight that conflicts with the design. Prefer the project control or a native stylable select whose open picker you have verified in target browsers; where the expanded picker cannot be styled, use an existing accessible Select/Listbox component. Preserve the accessible label, keyboard navigation, Escape to dismiss with focus restored to the trigger, and form submission of the selected value. Don't build a div-click imitation.
- **Select verification.** When changing a select, exercise the part you touched in the target browser. For trigger layout, check a long label, arrow clearance, and the full click target. For picker behavior, open it, move through the options, make a selection, then reopen it and press Escape to check focus return. Check disabled, RTL, or forced-color rendering when the change affects those states.
- **Button with icon and text:** Start with a 16px glyph, 6–8px gap, and **2px more padding on the text side than the icon side** (14px / 12px; compact 12px / 10px). Swap the start/end values for a trailing icon and use logical padding for RTL. Check the actual glyph's visual weight before adjusting. Use a recognizable glyph and a visible label if the action isn't self-evident. Center icon-only buttons independently, with an accessible name and an approximately 48px touch target.

## Five checks to preserve

- **Copy punctuation (no middle dot `·`).** Never use the middle dot `·` (`U+00B7` / `・`) as a separator in UI copy, status lines, secondary descriptions, metadata, or headings. Join related clauses with a comma (`，` in Chinese, `, ` in English) or separate distinct fields with layout spacing and typography/color hierarchy instead.
- **Type hierarchy.** When every heading feels heavy, start by comparing body at 400 with supporting headings at 400–500. Keep stronger weights where they carry hierarchy or brand intent.
- **Control text.** If comparable labels compete, try a 1px reduction on the less important control label. Don't shrink a label that is already small, primary, or hard to read at its rendered size.
- **Contrast.** Check normal-size text at 4.5:1 for AA; large text can use 3:1. Check meaningful icons, control outlines and state cues against adjacent colors when needed to identify them. For glass, gradients, and image overlays, test the weakest plausible composited background, not just a CSS token. Treat placeholders, active labels, and selected states as readable content, not disabled decoration.
- **Nested corners.** For concentric circular corners and a uniform inset, use `max(0, outer radius - inset)`, measuring from the visible edge and counting the border. Example: nested corners inside a 32px shell with 5px inset start at 27px. Check optically if tƒhe inset varies or the shape is not circular.
- **Motion.** Routine tool controls appear and update in place immediately. For example, switching from “取得控制权” to “停止” updates the label and state without a slide, fade, or scale animation. For interactions where motion helps convey a change, try 160–200ms ease-out and keep most short feedback under 300ms. Longer transitions are fine if the user benefits from tracking the change. Keep input responsive and remove or simplify nonessential movement for reduced motion.
