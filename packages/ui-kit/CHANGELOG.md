# @kubermatic/ui-kit

## 0.8.0

### Minor Changes

- [#138](https://github.com/kubermatic/ui-kit/pull/138) [`e664581`](https://github.com/kubermatic/ui-kit/commit/e66458197ab15e2017713393ac0b638238c97050) Thanks [@iammerus](https://github.com/iammerus)! - `DataTable` can render a tree. Pass `getSubRows` to nest rows. An expanded row's children render
  beneath it and are paged with the other rows. `aria-rowcount` now counts the expanded rows too.
  
  The table draws no toggle. Render one in a cell with `row.getCanExpand()`, `row.getIsExpanded()` and
  `row.toggleExpanded()`, and indent the cell by `row.depth`. Pass `getRowCanExpand` when children
  load on demand and are not in `data` until the first expand. Pass `getRowId` as well, so expanded
  rows stay expanded when the order changes. Rows also stay expanded when `data` changes, so loading
  a row's children no longer collapses it.
  
  Search only matches top-level rows. A child whose parent does not match is not found, even when it
  is expanded. Turn search off for a tree whose children are what people look for.
  
  If a Storybook `meta` uses `component: DataTable`, type it as `component: DataTable<YourRow>`.
  Otherwise the spread `args` widen the row type, and `columns` no longer typecheck.

- [#138](https://github.com/kubermatic/ui-kit/pull/138) [`e664581`](https://github.com/kubermatic/ui-kit/commit/e66458197ab15e2017713393ac0b638238c97050) Thanks [@iammerus](https://github.com/iammerus)! - `DataTable` no longer jumps back to page 1 when `data` changes. A list that refetches in the
  background passes a new array on every poll, so a reader on page 2 was sent to page 1 each time.
  The page is now kept across refetches. Typing in the search box or changing the
  sort still goes back to page 1. If rows are removed and the current page no longer exists, the table
  moves to the last page that does.
  
  Nothing to change in your code. If a test expected the old reset after rerendering with new
  `data`, update it to expect the page to be kept.

- [#165](https://github.com/kubermatic/ui-kit/pull/165) [`ad7ac33`](https://github.com/kubermatic/ui-kit/commit/ad7ac33dd9e27b699e2def7b7ad370b99c860c2b) Thanks [@scheeles](https://github.com/scheeles)! - `Button` and `MenuItem` take a `disabledReason`. It disables them and shows the reason in a tooltip,
  for example when the user lacks a permission.
  
  ```tsx
  <Button disabledReason={canEdit ? undefined : 'You need the editor role.'}>Edit</Button>
  ```
  
  A tooltip around a `disabled` button never opens, because such a button takes neither focus nor
  pointer. If you wrapped it in a `<span>` to work around that, use this prop instead.

- [#153](https://github.com/kubermatic/ui-kit/pull/153) [`610024b`](https://github.com/kubermatic/ui-kit/commit/610024bdf7f7ca9091351cf90533d29c8768aa9d) Thanks [@scheeles](https://github.com/scheeles)! - New `Meter` and `Progress` bars.
  
  `Meter` shows how much of a known limit is in use, such as a quota. Pass `valueText` ("12 / 16 vCPU")
  so the state does not depend on the colour alone. `Progress` shows a task that is running and will
  finish, such as an upload; `value={null}` makes it indeterminate.

- [#152](https://github.com/kubermatic/ui-kit/pull/152) [`a39cb5e`](https://github.com/kubermatic/ui-kit/commit/a39cb5e3e992168c83dd7f75f23b64e461b9be19) Thanks [@scheeles](https://github.com/scheeles)! - New `NumberInput`: a number field with step buttons, for replica counts, ports and sizes.
  
  Use it instead of `<Input type="number">`, which changes its value when the page is scrolled over a
  focused field. The value is `number | null`. A typed value outside `min`/`max` is clamped on blur;
  pass `allowOutOfRange` if your schema should report it instead.

- [#154](https://github.com/kubermatic/ui-kit/pull/154) [`372e545`](https://github.com/kubermatic/ui-kit/commit/372e545395f27c7a9c0bdf8a83ad210e0eba2ac6) Thanks [@scheeles](https://github.com/scheeles)! - New `Stepper`: shows where the user is in a multi-step form.
  
  It renders the steps only. Your wizard owns the current step and renders the panels. Completed steps
  can be revisited; later ones are disabled unless you pass `allowSkip`.

- [#164](https://github.com/kubermatic/ui-kit/pull/164) [`6d70d11`](https://github.com/kubermatic/ui-kit/commit/6d70d11ebb24e6f60fdbb78d6f1a82bccbbb9dc9) Thanks [@scheeles](https://github.com/scheeles)! - `TabsList` scrolls sideways when its tabs do not fit, for example on a phone. Until now the tabs ran
  over the edge of the page.
  
  Remove any `overflow-x-auto` wrapper you added for this. The list cuts off what sticks out of it, so
  two details look different: the focus ring is drawn inside the tab, and the `underline` list is one
  pixel taller, with the selected line above the border instead of on top of it.

### Patch Changes

- [#162](https://github.com/kubermatic/ui-kit/pull/162) [`bf318dc`](https://github.com/kubermatic/ui-kit/commit/bf318dc03f404474511448b015f4ca7e47e6a1f7) Thanks [@scheeles](https://github.com/scheeles)! - `Field` marks its control as invalid while it shows an `error`, so the control
  gets a red border and screen readers announce it.

- [#161](https://github.com/kubermatic/ui-kit/pull/161) [`7811852`](https://github.com/kubermatic/ui-kit/commit/7811852b299ca8cb3ef8b303dee3b0cbacd858df) Thanks [@scheeles](https://github.com/scheeles)! - The actions of a `PageHeader` wrap on narrow screens.
  
  Before, several buttons stayed in one line and ran off the edge of a phone. Nothing to change in your code.

## 0.7.0

### Minor Changes

- [#100](https://github.com/kubermatic/ui-kit/pull/100) [`ef54e67`](https://github.com/kubermatic/ui-kit/commit/ef54e678b912f5ea9585ba0998b5c6184959f376) Thanks [@mstruebing](https://github.com/mstruebing)! - `DataTable` now runs on TanStack Table v9 (9.3.1). Most column code needs no change.
  
  - **No change needed** for columns that use `accessorFn`, or an `accessorKey` that names a real field of the row type. `createColumnHelper` and the other table types still come from `@kubermatic/ui-kit`, with the same generics.
  - **Stricter `accessorKey`.** A plain column object whose `accessorKey` names a field the row type does not have now fails type-checking. Fix the key, or switch to `accessorFn`. Nested paths such as `'metadata.name'` still work.
  - **Row types must be objects or arrays** (TanStack's `RowData`). Interfaces and object types already satisfy this.
  - **Small tables sort like large ones.** Tables with 10 or fewer rows used to sort text case-sensitively; they now sort case-insensitively, like larger tables. Update any snapshot or test that relied on the old order.
  - **`DataTablePagination` takes the kit's `TableInstance`.** A table built directly with TanStack v8's `useReactTable` is no longer accepted; use `DataTable`, which paginates by default.
  - **TanStack Table v9 is bundled** as a direct dependency. Do not install `@tanstack/react-table` yourself for kit tables. If your app has its own v8 copy for other tables, it stays independent of the kit's.

## 0.6.2

### Patch Changes

- [#92](https://github.com/kubermatic/ui-kit/pull/92) [`af52e99`](https://github.com/kubermatic/ui-kit/commit/af52e99880a1a598bbb23a67c6a5951f972e2f6f) Thanks [@iammerus](https://github.com/iammerus)! - Remove the blank space above matching options in Combobox and MultiCombobox dropdowns while preserving the no-matches message and screen reader announcements.

## 0.6.1

### Patch Changes

- [#50](https://github.com/kubermatic/ui-kit/pull/50) [`08d2e80`](https://github.com/kubermatic/ui-kit/commit/08d2e80f81dcd889f6b21041896a29ac04727415) Thanks [@mstruebing](https://github.com/mstruebing)! - Fix the combobox suggestion popup anchoring to the wrong element.
  
  `MultiCombobox` sized its popup from the `<input>` rather than from the field,
  so with chips selected the popup took the width of whatever gap was left on the
  chip row and resized and shifted on every selection change. `Combobox` had the
  same missing anchor; its input is full-width so it looked right, but the popup
  still came out two pixels narrow and a pixel off, because the input excludes the
  field's borders.
  
  Both controls now render their field box as a `Combobox.InputGroup`, which is
  the element Base UI anchors the popup to. The popup matches the field in both,
  and stays put as chips are added, removed, or wrapped.
  
  The props of both components are unchanged, and `className` still applies to the
  outer field box. Each control renders one extra wrapper element, and the field
  box gains `role="group"` plus Base UI's `data-open`, `data-disabled`,
  `data-popup-side` and `data-placeholder` attributes.

## 0.6.0

### Minor Changes

- [#29](https://github.com/kubermatic/ui-kit/pull/29) [`5cfe3f2`](https://github.com/kubermatic/ui-kit/commit/5cfe3f22c98a6d933d3a72f05ca8209d9f136439) Thanks [@mstruebing](https://github.com/mstruebing)! - Interactive components now carry `cursor-pointer` themselves, so a consumer no
  longer has to add it to every control it renders.
  
  No UA stylesheet gives a `<button>` the pointer cursor — only links get it —
  and the kit was not overriding that. Every product was therefore reapplying
  `cursor-pointer` by hand, and the screens where somebody forgot looked inert
  under the mouse: a menu's "⋯" trigger, a workspace row, a tab.
  
  Covered now: `Button` (and everything built on it, including `buttonVariants`
  on an anchor), `MenuTrigger` and every menu row, `TabsTab`, `SelectTrigger`
  and `SelectItem`, the combobox's list items, clear and open controls,
  `SidebarMenuButton` and `SidebarTrigger`, `Checkbox`, `Switch`,
  `RadioGroupItem`, the tag-input's remove buttons, and the close buttons on
  `Dialog`, `Drawer` and toasts. Disabled states are untouched and keep the
  arrow or `not-allowed` they already had.
  
  **Two rows change on purpose.** `MenuItem` and `SelectItem` were
  `cursor-default`, copied from shadcn, which in turn copies the desktop
  convention that a native menu row does not take the pointer. On the web that
  reads as "not clickable" next to every other control on the page, and both
  products had already overridden it row by row. If you want the old behaviour
  on a particular menu, pass `className="cursor-default"` — `cn` merges it and
  the kit's class drops out.
  
  **Delete your own overrides.** A `cursor-pointer` you pass yourself still
  wins, so nothing breaks if you leave them, but they are now noise. Worth
  grepping for before your next release.
  
  `MenuTrigger` was a bare re-export of Base UI's trigger and is now a thin
  component, so that it has somewhere to put the class. It still ships no
  appearance of its own — a "⋯", an avatar and a `Button` look nothing alike —
  and Base UI's props pass straight through, `className` callback and `payload`
  generic included. It gains `data-slot="menu-trigger"`, which is new to style
  or select against.

## 0.5.0

### Minor Changes

- [#27](https://github.com/kubermatic/ui-kit/pull/27) [`9def816`](https://github.com/kubermatic/ui-kit/commit/9def816a71b747673d8a6b76f3c64d38aee18463) Thanks [@mstruebing](https://github.com/mstruebing)! - Headlines are now white on dark, instead of blue.
  
  On the dark palette `--heading` was `#4183B2`, a lightened Aegean measuring
  4.60:1 on the background — past the AA text minimum by a rounding error, and in
  practice dim and hard to scan at headline weight. No blue is both legible on
  Dark Azure and still recognisably Aegean, so the role now follows
  `--foreground` there (18.90:1) and headlines are the brightest text on the
  page. The light palette is unchanged and keeps brand Aegean.
  
  Everything drawing `text-heading` changes colour on dark: `Text` `h1`/`h2`/`h3`
  and `tone="heading"`, `PageHeader`, `DialogTitle`, `DrawerTitle`,
  `ConfirmDialog` and `Brand`. Screenshot tests that capture a dark theme need
  new baselines. To keep the blue, override the role:
  `<ThemeProvider tokens={{ dark: { heading: '#4183b2' } }}>`.

## 0.4.0

### Minor Changes

- [#19](https://github.com/kubermatic/ui-kit/pull/19) [`e41197a`](https://github.com/kubermatic/ui-kit/commit/e41197a113b411ca57fd07f63db95aa4581ade94) Thanks [@mstruebing](https://github.com/mstruebing)! - Split `primary` and `destructive` into a surface role and a text tone, and
  re-tune both for the dark palette.
  
  On a dark page the two jobs pull in opposite directions. As text on
  `background`, a hue wants to be **light** — the lighter it goes, the better it
  reads. As a surface carrying its own label, it wants to be **dark** — the
  lighter it goes, the worse that label reads. One value had to sit where those
  demands crossed, which is how `--primary` ended up at `#1287B4` with Dark Azure
  text: 4.64:1 in both directions. Both cleared AA, and the button still looked
  wrong, because 4.64:1 is the floor rather than a margin — a near-black label on
  a saturated mid-tone reads as a mistake.
  
  Each role now goes where it wanted to be. In the dark palette the surface
  darkens to the light theme's corrected Cerulean and carries white text, and the
  tone keeps the lightened value it was always good at:
  
  | role                       | light                          | dark                       |
  | -------------------------- | ------------------------------ | -------------------------- |
  | `--primary`                | `#007DAA`                      | `#1287B4` → **`#007DAA`**  |
  | `--primary-foreground`     | `#FFFFFF`                      | Dark Azure → **`#FFFFFF`** |
  | `--primary-tone`           | _new_, follows `--primary`     | _new_, `#1287B4`           |
  | `--destructive`            | Maroon                         | `#C85D55` → **`#C05046`**  |
  | `--destructive-foreground` | `#FFFFFF`                      | Dark Azure → **`#FFFFFF`** |
  | `--destructive-tone`       | _new_, follows `--destructive` | _new_, `#C85D55`           |
  
  Dark-mode button labels go from 4.64:1 to 4.65:1 (primary) and 4.69:1
  (destructive) — now on white, which is the readable direction — while the
  surfaces keep 4.06:1 and 4.03:1 against the page, well clear of the 3:1 that
  SC 1.4.11 asks of a control. Text tones are unchanged at 4.64:1. The light
  palette is untouched: it has no tension between the two jobs, so each tone
  simply follows its surface.
  
  `CONTRAST_PAIRS` gained the two surfaces at the 3:1 graphic threshold, which is
  what now stops `--primary` being darkened indefinitely to buy its label more
  contrast.
  
  **No change is needed in consuming apps.** Components were repointed
  internally: `Text tone="primary|destructive"`, `Button variant="link"`, the
  active tab, `Alert`/`Toast` tone borders and icons, outline `StatusBadge`,
  destructive menu items, `Field` errors and the required-field asterisk, and
  invalid form-control borders all resolve to the new tones.
  
  **If you reference the roles directly**, `text-primary` and `text-destructive`
  still work but now name the _surface_, which is darker on dark. Anything drawn
  on `background` — link text, an icon, a hairline — should move to
  `text-primary-tone` / `text-destructive-tone`. Filled usages (`bg-primary`,
  `bg-destructive` with their `-foreground`) are unchanged. Custom palettes
  passed to `ThemeProvider` should define the two new roles; without them those
  utilities resolve to nothing.

## 0.3.0

### Minor Changes

- [#15](https://github.com/kubermatic/ui-kit/pull/15) [`1b3a739`](https://github.com/kubermatic/ui-kit/commit/1b3a739da7bc8f2c221ee938ebb6b22d9f8b665d) Thanks [@mstruebing](https://github.com/mstruebing)! - `TableRow` is now inert unless you pass `interactive`, and `DataTable` only
  marks rows interactive when `onRowClick` is set.
  
  Previously every row highlighted on hover — header rows, skeleton rows, the
  empty-state row, and the rows of read-only tables alike. A cue that appears on
  everything tells the user nothing, so a read-only table and a navigable one
  were indistinguishable until you clicked one and found out.
  
  **If a table of yours loses its hover highlight, that table had no `onRowClick`
  and was never clickable.** That is the fix, not a regression. If the rows _are_
  targets, give `DataTable` an `onRowClick`; if you are composing the `Table`
  primitives by hand, pass `interactive` on the rows that are targets:
  
  ```tsx
  <TableRow interactive onClick={() => navigate(href)}>
  ```
  
  An interactive row now also carries `cursor-pointer`, `data-interactive="true"`
  and the `group/row` hover group. The group is there so the link in the first
  cell can underline on row hover:
  
  ```tsx
  <a href={href} className="group-hover/row:underline">
    {name}
  </a>
  ```
  
  That link is still your job, and still worth doing — `onRowClick` deliberately
  does not make the `<tr>` focusable, so without a real link in the row the list
  is unreachable by keyboard.

### Patch Changes

- [#16](https://github.com/kubermatic/ui-kit/pull/16) [`00147ef`](https://github.com/kubermatic/ui-kit/commit/00147eff5284a8d58d8555dc42cd2452485c0cd5) Thanks [@mstruebing](https://github.com/mstruebing)! - Correctly mark tabs as selected visually when they are selected.

## 0.2.0

### Minor Changes

- [#3](https://github.com/kubermatic/ui-kit/pull/3) [`82a0f31`](https://github.com/kubermatic/ui-kit/commit/82a0f31e053291cd9c0774aedf2934975c28969a) Thanks [@mstruebing](https://github.com/mstruebing)! - Initial implementation.
