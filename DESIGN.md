# LendLoop design system

Read this before you build or change a screen.

- **Values** are in `app/globals.css`. This file says what each one is for. Only the two page colors are repeated, in `app/layout.tsx` for the bar of the browser, and a test compares them.
- **Components** are in `components/ui/` (primitives) and `components/` (shared parts). Parts that one screen uses stay in the folder of that screen.
- **To see everything**, run `pnpm dev`, sign in and open `/kitchen-sink`. The page is off in production.
- **Checks:** `pnpm lint` refuses a restyled primitive, raw form elements, browser popups and links without a direction. `pnpm test` checks contrast, light surfaces, raw values, the theme switch in headers and motion on scroll or hover, that this file names every color role and component, and that the kitchen sink shows every component.

If a shared part is missing or wrong, change it here. Do not add a second version next to a screen.

## Color

Each role has one light and one dark value. Use the role, never a hex value or a palette class such as `gray-500`.

### Surfaces

| Role | Classes | Use |
|---|---|---|
| `background` | `bg-background` | The page, and the board behind a tool drawing |
| `card` | `bg-card` | Rows, cards, dialogs and popups. They have no shadow, and only popups have a border |
| `fill` | `bg-accent`, `bg-secondary` | Hover, the focused option, a range of days, skeletons, the pale shape under a tool |
| `scrim` | `bg-scrim` | Behind an open dialog |

### Text, lines and actions

| Role | Classes | Use |
|---|---|---|
| `foreground` | `text-foreground`, `bg-primary` | Text. As `primary`, the fill of the main action and of the current filter |
| `primary-foreground` | `text-primary-foreground` | Text on `bg-primary` and on `bg-destructive` |
| `muted-foreground` | `text-muted-foreground` | Details, hints and links that are not current |
| `border` | `border-border` | Decoration only: the header line, neutral badges, closed loans |
| `input` | `border-input` | The edge of a control or popup |
| `brand` | `text-brand`, `ring-ring` | Links and the focus ring |

- **In the light theme, the page, cards, dialogs and popups are never white, almost white or cream.** They stay a cool grey.
  Why: white was too bright, and cream belongs to another product. <!-- 2026-12-24 -->
- Avoid `border` as the edge of a control. It has less than 3:1 on every surface, so the control would be hard to find. Use `input`.

### Status

| Role | Classes | Use |
|---|---|---|
| `positive`, `positive-tint` | `text-positive`, `bg-positive-tint` | Available |
| `warning`, `warning-tint` | `text-warning`, `bg-warning-tint` | Waits for an answer |
| `brand`, `brand-tint` | `text-brand`, `bg-brand-tint` | Approved |
| `destructive`, `destructive-tint` | `text-destructive`, `bg-destructive-tint`, `bg-destructive` | Overdue, errors, and the button that removes something |

- A color never carries the meaning alone. The text says it too.

## Type

Geist for the interface. Bricolage Grotesque (`font-display`) only for the tagline, page titles and the wordmark.

| Style | Classes |
|---|---|
| Page title | `PageHeader` |
| Section and dialog title | `text-xl font-semibold tracking-title` |
| Name of a tool or person | `font-medium` |
| Body and dialog text | no size class |
| Buttons, labels, details, hints, errors | `text-sm` |
| Fields | `text-base pointer-fine:text-sm`, because iOS zooms into smaller text |
| Badge | `text-xs font-medium` |

- The body size is set on `body`. Do not add a class for it: `cn` reads an unknown `text-*` class as a color.
- Dates and counts use `tabular-nums`.
- Long text stops at `max-w-[65ch]`. Names and descriptions come from members, so they wrap with `wrap-break-word`.

## Shape and space

| Item | Classes |
|---|---|
| Buttons, badges, filter links | `rounded-full` |
| Fields, and the board in a card | `rounded-md` |
| Options in a popup | `rounded-lg` |
| Rows, cards, dialogs, popups | `rounded-xl` |
| Control height | `h-9`, and `pointer-coarse:min-h-11` for touch |
| Between rows, between cards | `gap-2`, `gap-3` |
| Label to field, between fields | `gap-2`, `gap-5` |
| Title to content, between sections | `mb-6`, `gap-10` |

- An inner corner is the outer corner minus the space between them. The three sizes are made for that: `rounded-md` for the board in a card, `rounded-lg` for an option in a popup.
- Nothing has a shadow. Surfaces separate by color.

## Motion

- `--ease-out` is for things that appear or leave. `--ease-move` is for things that travel.
- Dialogs and popups use `dialog-motion`. List items use `LIST_ITEM_MOTION` from `components/list.tsx`.
- `--time-exit`, `--time-enter`, `--time-move` and `--time-tool` are the usual durations. A page change, a theme change and the hover and press of a control have their own.
- **Every link to another page has a direction:** `transitionTypes={["nav", "nav-forward"]}`, or `"nav-back"` when the page is further left in the menu. A link that only changes the filter of its page has `["filter"]`.
  Why: the page moves the same way as the marker in the menu, so people see where they went. <!-- 2026-12-24 -->
- **Never reveal a section on scroll, and never let a card grow on hover.** Motion shows that something changed: a tool left, a row moved, a dialog opened.
  Why: motion without a change looks generated, and a card that grows looks like a button. <!-- 2026-12-24 -->
- Everything that moves has a `prefers-reduced-motion` version.
- Hover changes color only, never size or weight.

## Components

"Example" is a real use to copy.

### Primitives, `components/ui/`

| File | Use | Example |
|---|---|---|
| `button` | Actions. `default` for the one main action of a view or dialog, `outline` for the others, `destructive` only inside a confirmation, `ghost` for icon buttons, `field` for a button that opens a picker | `app/(app)/tools/request-dialog.tsx` |
| `badge` | A state in one or two words. Use the ready ones in `status-badge` first | `components/status-badge.tsx` |
| `input`, `textarea`, `select`, `label` | Fields. Every field has a visible `Label` | `app/(app)/listings/tool-form-dialog.tsx` |
| `dialog` | A form | `app/(app)/tools/request-dialog.tsx` |
| `alert-dialog` | Only through `ConfirmButton` | `components/confirm-button.tsx` |
| `popover`, `calendar` | Only through `DateField` | `components/date-field.tsx` |
| `skeleton` | Only through a skeleton that has the shape of the real content | `components/list-skeleton.tsx` |

- Avoid `className` for the size, padding, corner, color or type of a primitive. Every screen would get its own version. Use a `variant` or `size`, or add one. Classes for its place, such as `w-full`, are fine.
- Avoid a `Button` that navigates without `asChild` and a `Link`. It could not be opened in a new tab.
- One `default` button for each view or dialog. In a list, each row may have its own.

### Shared parts, `components/`

| File | Use | Example |
|---|---|---|
| `page-header` | The `h1` of a page and its main action | `app/(app)/listings/page.tsx` |
| `site-header` | The header of the signed-in pages, in the layout | `app/(app)/layout.tsx` |
| `filter-links` | Views of one page that belong in the URL | `app/(app)/tools/tool-browser.tsx` |
| `theme-toggle` | Light and dark | `components/site-header.tsx` |
| `list` | `ToolGrid` for cards, `ListSection` for titled rows, `ListLimit` when the server cut the list | `app/(app)/incoming/incoming-requests.tsx` |
| `tool-card` | A tool in a grid | `app/(app)/listings/my-listings.tsx` |
| `tool-board` | The drawing of a tool | `components/tool-card.tsx` |
| `row` | Any other list item | `app/(app)/admin/member-row.tsx` |
| `loan-row`, `loan-timeline` | A loan. The timeline is part of the row | `app/(app)/requests/my-requests.tsx` |
| `status-badge` | `LoanBadge`, `AvailabilityBadge`, `TrustedBadge` | `components/loan-row.tsx` |
| `pending-button` | A button that waits for the server. It keeps its width while its text changes | `components/confirm-button.tsx` |
| `confirm-button` | An action that cannot be undone | `app/(app)/listings/my-listings.tsx` |
| `date-field` | One day | `app/(app)/tools/request-dialog.tsx` |
| `error-text` | An error of a form or row. Screen readers announce it | `app/(app)/tools/request-dialog.tsx` |
| `text-link` | A link that is not a button and not in a menu | `app/(app)/tools/tool-browser.tsx` |
| `empty-state` | An empty list. It says what belongs there and offers the next step | `app/(app)/requests/my-requests.tsx` |
| `list-skeleton` | A list that loads | `app/(app)/tools/page.tsx` |
| `page-not-found` | A page that does not exist or is not for this member | `app/not-found.tsx` |
| `user-gate` | Around everything that needs the signed-in user | `app/(app)/listings/page.tsx` |
| `providers` | The Convex client, in the layout | `app/(app)/layout.tsx` |

- **Every page header has the `ThemeToggle`.**
  Why: without it, people cannot see that there is a light and a dark theme. <!-- 2026-12-24 -->
- **Never open the date, time, color or option popup of the browser.** Use `DateField` for a day and `Select` for a choice.
  Why: that popup ignores the theme and looks foreign in a dialog. <!-- 2026-12-24 -->
- Avoid a raw `<button>`, `<input>`, `<select>` or `<textarea>` in a screen. It would miss the focus ring and the touch height. Use the primitive.
- Avoid an error that looks like an empty list. People would think that their data is gone. Use `error.tsx` or `error-text`.

## Writing

- Buttons say what happens: "Delete listing", not "OK". The way out of a dialog is "Go back".
- A waiting button says "Saving…", or "Sending…" when it sends a request.
- Errors say what to do next, and the input stays.
