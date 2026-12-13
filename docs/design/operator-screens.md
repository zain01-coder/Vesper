# Operator screens (kitchen board, admin, dashboard)

Used under pressure and hundreds of times a day. Plain, fast, legible, consistent.

## Look
- Flat tonal surfaces (bg, surface-1, surface-2) with 1px hairlines. No glass, no glow, no gradients, no shadows for decoration, no depth transforms.
- Sans-serif only for page titles, section titles, labels and data. The serif display face is for the VESPER logo and customer-site headlines only.
- Tabular numerals (`font-variant-numeric: tabular-nums`) for every number: money, counts, times, quantities.
- Status is ALWAYS shown as text. Colour may reinforce it but never carries it alone.
- Body text is ink-muted or brighter. Small labels meet 4.5:1 contrast on their real background.
- Accent yellow: the one primary action on the screen, one key value, and focus rings. Never on a zero value, never on more than one competing action.
- Money: "PKR 1,250.00" style, one format everywhere, produced from server values only.

## Page structure (identical on every operator page)
1. Small label line above the title: `ADMIN / PAGE NAME` (kitchen: `KITCHEN`), uppercase, letter-spaced, ink-muted.
2. Page title (h1), sans, one size across all operator pages.
3. Optional one-line description in ink-muted.
4. Primary action for the page aligned to the right of the title row (max one accent button).
5. Content sections with section titles (h2), one consistent size and spacing.
Do not mix serif and sans headings on these pages.

## States (every list, table and panel has all three)
- Loading: a stable skeleton or plain "Loading" text, no layout jump.
- Empty: plain sentence saying what is empty and what to do ("No orders match these filters. Clear filters."). Panels keep their size so the layout stays visible.
- Error: what failed in plain words, the server's message if there is one, and a Retry action. A failed refresh never wipes data already on screen.

## Tables and lists
- Desktop: table with sticky header; phone: stacked rows with the same information.
- Filters live in the URL so a refresh keeps them. Pagination with a visible range ("1 to 25 of 140").
- Row actions show only legal next steps. Actions the server would refuse are disabled with a visible reason, and the server's message is shown if it still refuses.
- Destructive or irreversible actions (cancel order, deactivate user) use a confirmation dialog with a clear verb ("Cancel order", not "OK"). Cancelling an order requires a reason.

## Kitchen board specifics
- Lanes: New, Preparing, Ready. Each lane is a bordered panel filling the viewport height, with a plain-text empty state.
- Summary strip: active orders, oldest waiting time, late orders, target preparation minutes.
- Ticket: order number, elapsed time, items with quantity and notes, order type, text "LATE" when late, text "NEW" for new tickets, one large primary action for the next legal step.
- Large type, high contrast, touch targets at least 44 px. Never show prices or customer data.
- Polling, not WebSockets. Show "Last updated" and connection state as text. Keep the last good data on a failed poll.

## Forms (settings, staff, menu editor)
- Label above the field, help text below, inline error text next to the field, never only a colour change.
- Percentages and money are entered the way a person thinks (16, not 0.16) and converted in one place.
- Saving shows in-flight, success and failure states. Sample values keep their SAMPLE note until the owner confirms them.

## Dashboard and charts
- Key figures as text with exact values. Charts are flat: no 3D, no gradient fills, no animated counters.
- Accent colour only for the one value that matters (for example today), and only when it is above zero.
- Provide the exact numbers as text next to or under every chart.
