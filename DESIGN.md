# Design system

The interface for the Aparna Grievance Management System. Tokens live in [`frontend/src/styles/globals.css`](frontend/src/styles/globals.css).

## Idea: a tile set-out

AEL makes building materials, including tiles. The interface borrows from how tiles are laid: square-shouldered surfaces sit together with 1px joints on a concrete-grey ground.

The signature element is the **stage course**. A grievance's six stages are a row of tiles: laid tiles are done, the coloured tile is where it stands now, blank tiles are still to come. Lists repeat it as a small six-part meter. Everything else stays quiet.

## What is and is not AEL's

- The blue `#005ca1` and a near-black navy were **observed on AEL's public website**. They are a reference, not an official specification.
- No AEL logo or company mark is used or imitated. The product name is set in text, and the favicon is a drawing of the stage course.
- The typeface, layout, status colours and components are this project's own.

## Colour

| Group | Tokens | Use |
|---|---|---|
| Steel | `steel-950` to `steel-100` | Top bar, headings, completed stages |
| Concrete | `ground #f0f0ee`, `surface #fff`, `line #dededa` | Page, panels, joints |
| Blue | `primary #005ca1` | Actions, selection, focus, current stage |
| Amber | `amber #d98e1f` | Demo controls, and anything waiting on the viewer |
| Red | `danger #a32a1c` | Overdue, rejected, destructive actions |

Each status has its own colour, icon and label, so colour is never the only signal. Priority is a four-bar mark with a label.

**Charts** use `#005ca1`, `#d9822b` and `#2f9e8f`, in that order. The set was run through a palette validator: it passed the colour-blindness checks, with one warning that the orange has 2.93:1 contrast on white. For that reason each multi-series chart has a legend and a table view.

## Type

Archivo Variable, bundled with the app. Headings and large figures use its wider setting (`.wide`). Body text is 14 to 15px, secondary text 12 to 13px. No all-caps labels.

## Shape and depth

Corners are 2 to 5px. Panels have a 1px border and almost no shadow. Only menus and dialogs float.

## Layout

- Dark top bar with search, demo role switcher (mock mode only), notifications and account menu. White 240px sidebar with sections for the role.
- Below 1024px the sidebar becomes a slide-in menu.
- Grievance tables become stacked entries on narrower screens. Setup and workload tables scroll sideways inside their panel, with the row menu pinned.

## Components

Built on Radix primitives in the shadcn/ui style, in `frontend/src/components/ui`. Grievance-specific parts are in `frontend/src/components/grievances`: stage course, stage meter, status badge, priority mark, table, timeline, attachment list.

## Motion

Only in response to an action: menus, dialogs and the mobile menu, 120 to 240ms. Turned off by the system "reduce motion" setting or in Profile and settings.

## Accessibility rules

- Every field has a visible label. Errors are linked to their field, and focus moves to the first one.
- Visible focus ring, skip link, keyboard-operable menus and dialogs.
- Icon-only buttons have a name.

These rules were followed and spot-checked. No formal WCAG audit or screen-reader test has been done.

## Avoid

Gradients, glass effects, decorative illustration, large rounded cards, coloured card backgrounds, entrance animation, and anything that suggests official AEL branding.
