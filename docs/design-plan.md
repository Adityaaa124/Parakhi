# Parakhi home redesign: design plan and wireframe

## Goals and user feel

- Fast, calm and obvious for a worried person in India, often on a phone.
- One clear path: choose Link, QR / UPI or Message, check it, read the verdict, act.
- Trust comes from plain words, visible checks, clear limits and an always-visible "Already paid?" strip. No fake claims, statistics or partner logos.
- Never say a result is "100% safe". A low score is "No strong signs", with a reminder that new scams can pass every check.

## Layout

- Desktop (1280px max, 12-column grid): deep indigo left sidebar (New check, History, Scam guide, Report fraud) and a slim white top bar with Sign in / Sign out.
- Main area: full-width "Already paid? Call 1930 or report at cybercrime.gov.in" strip, then the checker panel (7 columns) beside the result panel (5 columns).
- Below: Recent checks table (signed-in users) beside a short list of common UPI and KYC scams.
- Mobile: slim top bar with brand and Sign in, single-column checker then result, fixed bottom navigation bar with four icons.

## Visual system

| Role | Colour |
| --- | --- |
| Sidebar, headings | Indigo `#1E2461` |
| Primary actions, links, focus | Blue `#3346D3` |
| Brand highlight, used sparingly | Marigold `#FFB000` |
| Background | `#F3F5FB` |
| Surfaces | White `#FFFFFF` |
| No strong signs verdict | `#137A4B` |
| Be careful verdict | `#8A5300` on `#FFF1CC` |
| High risk verdict | `#C62828` |

- Verdict colours appear only in verdict areas, and always with a Lucide icon and a text label.
- Type: Mukta (Latin + Devanagari), self-hosted. Body 16px. Scale: 14px meta, 16px body, 18px lead, 20px section, 26px page title, 34px verdict.
- One icon set: Lucide. No emoji, no decorative all-caps labels, no gradients or glass effects.
- Hierarchy comes from spacing, type weight and borders, not identical rounded cards. Panels are a mix of plain sections, tables, divided lists and tinted verdict areas.

## Interaction

- Tabs: Link (Link icon), QR / UPI (QR icon), Message (Message icon). Arrow keys move between tabs.
- Each input has a Paste button. QR / UPI also has camera scan and an image drop zone. Images never leave the browser.
- While checking, the result column shows honest loading copy: what is being checked, that it usually takes a few seconds, and that the result will appear here. The frontend does not fake step-by-step progress because the backend returns one response at the end.
- Result order: verdict first, then What to do now, then expandable Reasons, with technical details behind Show details. Link results highlight the suspicious part of the domain. UPI results show who gets the money and how much.
- Empty result column: "Try an example" with three clearly labelled sample results: a fake KYC link (High risk), a refund QR (Be careful), and a bank OTP alert (No strong signs). Each result carries a "Sample result" label.
- Loading, error, empty and success states are designed. Motion happens only on user action and respects reduced motion.

## Accessibility

- WCAG AA colour contrast for text and controls on all surfaces.
- Visible 2px focus ring on every interactive element.
- 44px minimum touch targets, including tabs, fields, buttons and mobile nav items.
- Keyboard-operable tabs, forms, drop zone, disclosures, confirmations and navigation.
- Verdict meaning never relies on colour alone.
- Layout tested at 360px width.

## Mobile wireframe (360px)

```
+--------------------------------------+
| Parakhi                     Sign in  |  slim top bar
+--------------------------------------+
| ! Already paid? Call 1930 or report  |  visible strip
|   at cybercrime.gov.in               |
|                                      |
| Check a link, QR or message          |
| [Link] [QR / UPI] [Message]          |  tabs with icons
| +----------------------------------+ |
| | Paste a link                     | |
| | [ Paste ]                        | |
| +----------------------------------+ |
| [ Check link                      ]  |
|                                      |
| Result (or Try an example below)     |
| +----------------------------------+ |
| | High risk            [icon]      | |
| | Strong signs of a scam.          | |
| | What to do now                   | |
| | - Stop. Do not pay.              | |
| | [ Call 1930 ] [ Report ]         | |
| | > Reasons (3)                    | |
| | > Show details                   | |
| +----------------------------------+ |
|                                      |
| Common UPI and KYC scams             |
| - list ...                           |
+--------------------------------------+
| New | History | Guide | Report       |  bottom nav
+--------------------------------------+
```

## Desktop wireframe (1280px)

```
+----------------+----------------------------------------------------+
| Parakhi        |  slim top bar                         Sign in     |
| (marigold dot) +----------------------------------------------------+
|                |  ! Already paid? Call 1930 or report ...           |
| New check  [*] |  +---------------------------+  +-----------------+ |
| History        |  | Check a link, QR, message |  | RESULT          | |
| Scam guide     |  | [Link] [QR / UPI] [Msg]   |  | High risk  icon | |
| Report fraud   |  | [ input............ ]     |  | What to do now  | |
|                |  | [ Check link ]            |  | > Reasons (3)   | |
| privacy note   |  +---------------------------+  +-----------------+ |
|                |  +---------------------------+  +-----------------+ |
|                |  | Recent checks (table)     |  | Common UPI and  | |
|                |  | Type Item Verdict Time    |  | KYC scams list  | |
|                |  +---------------------------+  +-----------------+ |
+----------------+----------------------------------------------------+
```
