---
name: Minutes
description: Meeting notes turned into reviewable Notion tasks, on a screen that reads as a Notion page.
colors:
  page: "#ffffff"
  sidebar: "#f7f7f5"
  ink: "rgb(55, 53, 47)"
  ink-secondary: "rgba(55, 53, 47, 0.65)"
  ink-tertiary: "rgba(55, 53, 47, 0.5)"
  hairline: "rgba(55, 53, 47, 0.09)"
  hairline-strong: "rgba(55, 53, 47, 0.16)"
  hover-wash: "rgba(55, 53, 47, 0.06)"
  hover-wash-soft: "rgba(55, 53, 47, 0.03)"
  press-wash: "rgba(55, 53, 47, 0.12)"
  block-ground: "rgba(242, 241, 238, 0.6)"
  code-ground: "rgba(247, 246, 243, 1)"
  action-blue: "#2383e2"
  action-blue-hover: "#0077d4"
  action-blue-wash: "rgba(35, 131, 226, 0.14)"
  error-red: "#eb5757"
  error-red-ink: "rgb(212, 76, 71)"
  success-green-ink: "rgb(68, 131, 97)"
  chip-ink: "rgb(50, 48, 44)"
  chip-gray: "rgba(227, 226, 224, 0.5)"
  chip-brown: "rgb(238, 224, 218)"
  chip-orange: "rgb(250, 222, 201)"
  chip-yellow: "rgb(253, 236, 200)"
  chip-green: "rgb(219, 237, 219)"
  chip-blue: "rgb(211, 229, 239)"
  chip-purple: "rgb(232, 222, 238)"
  chip-pink: "rgb(245, 224, 233)"
  chip-red: "rgb(255, 226, 221)"
typography:
  display:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI Variable Display\", \"Segoe UI\", Helvetica, \"Apple Color Emoji\", Arial, sans-serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
  lede:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  quote:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "ui-sans-serif, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.5
  mono:
    fontFamily: "SFMono-Regular, Menlo, Consolas, \"PT Mono\", \"Liberation Mono\", Courier, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  chip: "3px"
  block: "4px"
  control: "6px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "14px"
  section: "18px"
  page-top: "48px"
  page-side: "96px"
  sidebar: "240px"
  page-max: "996px"
components:
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.action-blue-hover}"
  button-primary-sm:
    backgroundColor: "{colors.action-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  button-ghost-hover:
    backgroundColor: "{colors.hover-wash}"
    textColor: "{colors.ink}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.error-red-ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  chip:
    backgroundColor: "{colors.chip-gray}"
    textColor: "{colors.chip-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.chip}"
    padding: "0 6px"
    height: "20px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "30px"
  nav-item-current:
    backgroundColor: "{colors.hover-wash}"
    textColor: "{colors.ink}"
  view-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    padding: "0 8px"
    height: "34px"
  callout:
    backgroundColor: "{colors.block-ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
    padding: "14px 16px 14px 12px"
  property-row:
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.block}"
    padding: "4px 8px"
    height: "34px"
  table-cell:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "7px 8px"
  checkbox:
    backgroundColor: "transparent"
    rounded: "{rounded.chip}"
    size: "16px"
  checkbox-checked:
    backgroundColor: "{colors.action-blue}"
  code-block:
    backgroundColor: "{colors.code-ground}"
    typography: "{typography.mono}"
    rounded: "{rounded.block}"
    padding: "30px 16px 14px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.page}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
---

# Design System: Minutes

## Overview

**Creative North Star: "The Page Next Door"**

Minutes is a Notion page that happens to live on another server. The user pinned the world: mirror Notion's design language almost exactly, because the product sits beside Notion and should feel native there, while never using Notion's logo or wordmark or implying Notion made it. Every surface is a page: a 240px warm-gray sidebar, a breadcrumb top bar, an emoji page icon, a 40px bold title, a property block, view tabs, and a database table view. Proposed tasks are rows in that table, each with its source quote under the title, and every cell edits in place the way Notion's do.

Density is Notion's: 14px text, 30 to 36px rows, hairline separators instead of boxes, washes instead of fills on hover. Color comes almost entirely from select-chip tints (owners and flags) and from one blue that only ever means "the primary action" or a checked box. Depth is nearly absent; the page is flat, and the few shadows belong to buttons and floating layers.

The system rejects the generic SaaS dashboard: no cards, no hero, no gradients, no marketing sections. Everything a visitor sees is a block Notion users already know.

**Key Characteristics:**
- Notion page anatomy: sidebar, breadcrumbs, emoji page icon, bold title, properties, view tabs, table view.
- Warm ink rgb(55, 53, 47) and its alpha steps do all text, lines and washes.
- Select-chip tints carry owner identity and flag severity; nothing else is colored.
- Notion blue is reserved for the primary action and checked checkboxes.
- Flat surfaces; hover is a 6% ink wash, not a lift.
- Light and dark themes follow the operating system, with Notion's dark grounds.

## Colors

A warm-neutral page tinted by Notion's own select palette, with a single blue for commitment.

### Primary
- **Action Blue** (`action-blue`): the primary button (the table's write button, "Connect Notion to write", Setup's connect button when the server is ready), checked checkboxes, and the focus ring at 57% alpha. Hover deepens to `action-blue-hover`; `action-blue-wash` marks the selected row in a picker list.

### Neutral
- **Paper** (`page`): the page ground. Dark: #191919.
- **Sidebar Stone** (`sidebar`): the sidebar ground. Dark: #202020.
- **Warm Ink** (`ink`): all primary text, the selected view tab's 2px underline, the toast's ground, the numbered-list markers. Dark: rgba(255, 255, 255, 0.81).
- **Secondary Ink** (`ink-secondary`): property keys, nav items at rest, ghost buttons, table headers, quotes. Dark: rgba(255, 255, 255, 0.55).
- **Tertiary Ink** (`ink-tertiary`): icons in property keys and headers, counts, footers, empty placeholders, unchecked rows. Dark: rgba(255, 255, 255, 0.4).
- **Hairline** (`hairline`) and **Strong Hairline** (`hairline-strong`): table and property separators; the stronger one for outline buttons, quote rules and picker frames. Dark: 0.07 and 0.13 white.
- **Washes** (`hover-wash`, `hover-wash-soft`, `press-wash`): hover on nav items, editable cells and ghost buttons; the soft one on table rows, view tabs and toggles; the press wash only in the skeleton shimmer.
- **Block Ground** (`block-ground`) and **Code Ground** (`code-ground`): default callouts, the paste textarea, code blocks.

### Tertiary (select tints)
- **Chip tints** (`chip-gray` through `chip-red`, with `chip-ink` text): Notion's light select palette; dark mode swaps each for Notion's dark tint (for example `chip-blue` becomes rgb(20, 58, 78)). Owners get a tint hashed from their name across blue, green, purple, pink, orange, yellow, brown and red, so one person keeps one color. Flags use orange for doubt and gray for information. Callouts reuse the blue, yellow, red and green tints for connected, pending, error and all-clear states.

### Status inks
- **Error Red** (`error-red`, `error-red-ink`): failed write results, the danger button's text and its 50%-alpha inset border, and inline code text (Notion's inline-code convention). Dark ink: rgb(255, 115, 105).
- **Success Green** (`success-green-ink`): "Written, open in Notion" results only. Dark: rgb(82, 158, 114).

### Named Rules
**The One Blue Rule.** Action Blue appears only on the primary action and checked checkboxes. One blue button per view; links are warm ink with an underline, never blue.

**The Tint Is Identity Rule.** Chip tints encode a person or a flag severity. A chip's color is never decoration and never chosen per screen.

## Typography

**Display Font:** the system UI stack (ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Display, Segoe UI, Helvetica, Arial)
**Body Font:** the same stack
**Label/Mono Font:** SFMono-Regular, Menlo, Consolas, PT Mono (code blocks and inline code only)

**Character:** One family, Notion's, at every level. Hierarchy comes from size and weight steps, never from a second face. The system stack is the user's pinned world, not a default left in place.

### Hierarchy
- **Display** (700, 40px, 1.2, -0.01em): page titles only; 28px at 860px and below.
- **Headline** (600, 24px, 1.3): in-page section headings ("How it works", Setup's numbered steps), 32px above.
- **Title** (600, 20px, 1.3): sub-section heading; rendered note headings use 18px and 16px at 600.
- **Lede** (400, 16px, 1.55, max 64ch): the description under a page title; 14px on small screens.
- **Body** (400, 14px, 1.5): everything else, including table cells, chips and buttons. Task titles in the table use 500.
- **Quote** (400, 13px, 1.45, secondary ink): the source quote under each task title.
- **Label** (500 or 400, 12px): sidebar section labels, table footers, meta lines, the "why" notes under owners and dates. Sentence case.
- **Mono** (13px, 1.6): code blocks; inline code at 85% of its context.

### Named Rules
**The Tabular Count Rule.** Every count, date, duration and cost uses tabular numerals (`font-variant-numeric: tabular-nums`).

## Layout

A two-column frame: a 240px sticky sidebar and a fluid main column. The main column holds a 44px sticky top bar (breadcrumbs left, ghost and outline actions right) and a centered page capped at 996px with 48px top, 96px side and 120px bottom padding, so the text column is about 804px, as in a Notion page.

Inside the page, rhythm is tight and irregular in Notion's way: blocks sit 2px apart, properties are 34px rows on a 160px key column, section breaks are 18px with a hairline, headlines take 32px above. Table columns are fixed: 40px checkbox, flexible task, 150px owner, 130px due, 200px flags, with 1px hairline column rules.

At 860px and below the sidebar becomes a 260px off-canvas drawer with a 30% scrim, opened from a menu button in the breadcrumbs; the page padding drops to 20px top and 18px sides; property keys narrow to 128px; and the table becomes a list, each row a block with the checkbox pinned left and owner and due set inline.

## Elevation & Depth

Flat by default. Depth is tonal: the sidebar is one step darker than the page, callouts and code sit on a faint block ground, and hover is an ink wash. Shadows exist only where Notion has them.

### Shadow Vocabulary
- **Menu shadow** (`box-shadow: rgba(15,15,15,0.05) 0 0 0 1px, rgba(15,15,15,0.1) 0 3px 6px, rgba(15,15,15,0.2) 0 9px 24px`; doubled alpha in dark): floating layers only, the toast and the open mobile drawer.
- **Primary button edge** (`box-shadow: inset 0 0 0 1px rgba(15,15,15,0.1), 0 1px 2px rgba(15,15,15,0.1)`): gives the blue button a crisp edge.
- **Inset outlines** (`box-shadow: inset 0 0 0 1px` in strong hairline): outline buttons, the picker frame and the focused textarea draw their borders as inset shadows so they take no layout space.

### Named Rules
**The Wash Not Lift Rule.** Hover never moves or shadows an element; it lays a 3 to 6% ink wash under it.

## Shapes

Small, quiet corners in three steps: 3px for chips, checkboxes and inline code; 4px for cells, callouts, code blocks and view-tab tops; 6px for buttons, nav items, the picker and the toast. The brand mark is a 22px ink tile at 5px. Borders are 1px hairlines and run between things (rows, columns, the property block's bottom, the view bar) rather than around them; nothing on the page is a boxed card. Quotes and blockquotes take a left rule drawn as an inset shadow (2px for task quotes, 3px ink for note blockquotes).

## Components

### Buttons
Restrained and Notion-sized.
- **Shape:** gently rounded (6px), 32px tall, 28px for the small size used in bars and tables.
- **Primary:** Action Blue with white 500-weight text, 12px side padding (8px small), the edge shadow above. Disabled stays blue at 40% opacity.
- **Hover / Focus:** background shifts in 120ms; focus is a 2px ring of blue at 57% alpha, 1px offset.
- **Ghost:** transparent, secondary ink, wash and ink text on hover. The default for top-bar links and copy actions.
- **Outline:** transparent with an inset strong hairline; for "Connect Notion" in the top bar and Setup before the server is ready.
- **Danger:** red ink with a 50% red inset outline and a 10% red wash on hover; destructive actions only.

### Chips
- **Style:** Notion select options: 20px tall, 6px padding, 3px corners, 14px text in chip ink on a tint; no border. Empty values render as a borderless tertiary-ink "Empty" placeholder that appears on row hover (always on touch).
- **State:** in unchecked rows chips drop to 60% opacity. On small screens chips in properties wrap to multiple lines.

### Callouts
- **Corner Style:** 4px.
- **Background:** block ground by default; blue, yellow, red or green chip tints for state.
- **Shadow Strategy:** none.
- **Internal Padding:** 14px 16px 14px 12px, with a 16px drawn icon leading at 10px gap.

### Property Block
The signature layout under every page title: rows of a 160px key (drawn icon plus secondary-ink name) and a value area that washes on hover when editable. Native selects and date inputs sit inside the value unstyled. The block ends with a hairline.

### Database Table View
- **Header:** 34px, regular-weight secondary ink, a drawn property icon before each name, hairline column and row rules.
- **Rows:** 36px minimum cells with 7px 8px padding; row hover is the soft wash; editable cells take the stronger wash. Unchecked rows fade to tertiary ink.
- **In-place editing:** the title is a borderless auto-growing textarea; owner and due are invisible native select and date controls laid over the displayed chip or date, so a click anywhere in the cell opens the control.
- **Footer:** a 34px tertiary-ink line with the checked count and a hint.

### View Tabs
34px tabs in secondary ink with a 14px icon; the selected tab turns ink with a 2px ink underline sitting on the bar's hairline. The primary action sits at the right end of the view bar, where Notion places a database's blue New button.

### Inputs / Fields
- **Style:** borderless. Inline fields are transparent; the paste textarea sits on the block ground at 4px corners with 12px 14px padding.
- **Focus:** the textarea gains an inset strong-hairline outline; everything else uses the global blue focus ring.
- **Checkbox:** 16px, 3px corners, a 1.5px secondary-ink inset outline; checked fills Action Blue with a white drawn tick.

### Navigation
- **Sidebar:** sidebar-stone ground with a right hairline; a 40px head with the drawn mark and the name in 600; 30px nav items (drawn icon, 500 weight, secondary ink) that wash on hover and turn ink on the current page; 12px tertiary-ink section labels in sentence case; a 12px footer carrying the independence statement.
- **Top bar:** 44px, page ground, breadcrumbs in secondary ink with the last crumb in ink and a tertiary-ink slash.
- **Mobile:** the sidebar slides in from the left over 200ms on the expo-out curve with the menu shadow and a scrim.

### Toggles and Code Blocks
Toggles are Notion's: a 20px chevron that rotates 90 degrees over 160ms, a 500-weight summary, a 26px-indented body. Code blocks sit on the code ground at 4px corners, with a 12px language label top-left and a small ghost copy button top-right.

### Toast
A 6px ink pill with page-colored 500 text, centered 24px above the bottom, with the menu shadow; it rises 8px into place over 220ms.

## Do's and Don'ts

### Do:
- **Do** build every new surface as a Notion page: sidebar, breadcrumb top bar, emoji page icon (56px; 36px at 860px and below), 40px bold title, lede, property block, then blocks.
- **Do** keep Action Blue to the primary action and checked checkboxes; one blue button per view.
- **Do** color people and flags with the chip tints, hashing owners to a stable tint and using orange for doubt.
- **Do** draw UI and property icons from the one 16px set (1.4 stroke, round caps, currentColor), tertiary ink in keys and headers.
- **Do** separate with 1px hairlines between rows and sections, and show hover as an ink wash.
- **Do** define every theme value as a token with a dark-mode counterpart that follows `prefers-color-scheme`.
- **Do** use tabular numerals for every count, date and cost.

### Don't:
- **Don't** use Notion's logo, wordmark or any mark that implies Notion made Minutes; the brand mark is the drawn ink tile.
- **Don't** add cards, a hero, gradients or marketing sections; the screen is a page, not a landing page.
- **Don't** color links blue; links are ink with a strong-hairline underline that darkens on hover.
- **Don't** introduce a second typeface or a display face; hierarchy is size and weight in the system stack.
- **Don't** lift elements on hover or add shadows outside floating layers and the primary button's edge.
- **Don't** use emoji anywhere but the page icon; every other icon is drawn.
