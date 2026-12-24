---
name: The Movie Pool
description: Big posters on black, with a flip board for the two moments the whole group waits for.
colors:
  marquee-amber: "#FFB930"
  house-black: "#000000"
  board-charcoal: "#17181B"
  field: "#232428"
  save-bar: "#2B2D32"
  bar: "#3A3C42"
  tile-top: "#3B3D43"
  tile-bottom: "#303238"
  tile-seam: "#08090A"
  hairline: "#303238"
  field-edge: "#7E818B"
  white: "#FFFFFF"
  soft-white: "#B4B6BE"
  error-coral: "#FF7A6B"
typography:
  page-title:
    fontFamily: "Geist, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  film-title:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  secondary:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  menu-label:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  flip:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 600
    lineHeight: 1
rounded:
  poster-small: "0.6rem"
  field: "0.75rem"
  poster: "1.05rem"
  panel: "1.5rem"
  board: "1.65rem"
  save-bar: "1.95rem"
  pill: "9999px"
spacing:
  margin-phone: "16px"
  margin-wide: "24px"
  section-gap: "24px"
  film-row: "24px"
  board-inset: "28px"
  column: "72rem"
components:
  button-primary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.house-black}"
    rounded: "{rounded.pill}"
  button-primary-hover:
    backgroundColor: "rgb(255 255 255 / 0.8)"
  menu:
    backgroundColor: "{colors.bar}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "6px"
  menu-item-current:
    backgroundColor: "{colors.white}"
    textColor: "{colors.house-black}"
    rounded: "{rounded.pill}"
    height: "44px"
  save-bar:
    backgroundColor: "{colors.save-bar}"
    textColor: "{colors.white}"
    rounded: "{rounded.save-bar}"
    padding: "8px 8px 8px 24px"
  bid-field:
    textColor: "{colors.white}"
    rounded: "{rounded.field}"
    height: "52px"
  panel:
    backgroundColor: "{colors.board-charcoal}"
    textColor: "{colors.white}"
    rounded: "{rounded.panel}"
  film-board:
    backgroundColor: "{colors.board-charcoal}"
    rounded: "{rounded.board}"
    padding: "0 28px"
  poster-missing:
    backgroundColor: "{colors.field}"
    textColor: "{colors.soft-white}"
    rounded: "{rounded.poster}"
  flip-tile:
    backgroundColor: "{colors.tile-top}"
    textColor: "{colors.white}"
    typography: "{typography.flip}"
---

# Design System: The Movie Pool

## Overview

**Creative North Star: "The Reveal Board"**

The app looks like Apple TV at night: a black screen, large bold titles, and film posters that supply nearly all the colour. One idea gives it character. When something happens to everyone at once, the numbers turn over on a flip board, like the departures board in a train station.

Everything before the reveal stays calm, so the reveal is the one time the app performs.

The theme is dark only. It is a place to look at posters, and a light version would need a second set of decisions nobody asked for.

**Key Characteristics:**
- Black background, posters as the colour
- One floating menu: top centre on a computer, bottom on a phone
- Flip tiles for the countdown and the winning bids only
- Amber always means you
- White is the action colour

## Colors

Restrained: neutrals plus one accent. Every value lives in the theme's stylesheet; a component never names a colour of its own.

### Primary
- **Marquee Amber**: the signed-in player's name wherever it appears, and the tiles of a winning bid that is theirs. Nothing else.

### Neutral
- **House Black**: the page.
- **Board Charcoal**: the reveal board on a computer, and every grouped panel.
- **Field**: menus that drop down, and the card that stands in for a missing poster.
- **Field Edge**: the outline of an input. It is this light on purpose: an input's edge must stay readable (3:1) against black. The inside of an input is the same colour at 30% strength.
- **Bar**: the floating menu. **Save Bar** is one step darker, so the two read as separate things when they stack on a phone.
- **Tile Top / Tile Bottom / Tile Seam**: the two halves of a flip tile and the near-black line between them.
- **Hairline**: the line between films and between table rows.
- **White**: titles, the main button, the selected menu item, the keyboard focus ring.
- **Soft White**: secondary text. Nothing readable goes dimmer.

### Tertiary
- **Error Coral**: error text and the edge of a field that was refused. It is red-pink so it can never be mistaken for amber.

### Named Rules
**The Amber Means You Rule.** Amber never marks a button, link, warning, selection or winner. It always comes with the word "you", so colour never carries the meaning alone. Selected text is white on black for the same reason.

**The Sealed Rule.** Before a week closes, a film looks the same whether or not anyone else has bid. No colour, tile, count or movement may differ.

**The White Acts Rule.** The thing to press is white. Because amber is taken, a newcomer reaches for it as the "brand" button colour; that breaks the first rule.

## Typography

**Text font:** Geist (with the system sans-serif as fallback).
**Flip font:** Barlow Condensed SemiBold, inside flip tiles only. Only that one weight is loaded.

**Character:** Plain, heavy titles beside narrow station-board numbers.

### Hierarchy
- **Page title** (700, 38px phone, 48px from 768px, line height 1.05, tight spacing): one per page.
- **Film title** (700, 20px, 22px on the reveal board from 1024px).
- **Body** (400, 16px).
- **Secondary** (400, 14px, Soft White): dates, facts about a film, the "Lost:" line.
- **Menu label** (600, 13px phone, 15px from 768px). 12px is the smallest text allowed.
- **Flip numbers** (600): winning bids 34px on a phone, 48px from 1024px, 60px from 1280px. Countdown 46px on a phone, 52px from 768px.

Numbers in lists and money totals use equal-width digits, so columns line up.

### Named Rules
**The One Title Rule.** A page has one large title. Sections below it use panel titles, never a second large one.

## Layout

Content sits in one centred column, up to 1152px wide, with 24px side margins from 768px and 16px on a phone. Sections are 24px apart.

- **Top row:** the wordmark on the left and the name menu on the right. From 768px the menu pill sits between them, so the top of the page is one row.
- **Menu:** one floating pill, fixed in place. On a phone it spans the bottom of the screen, 16px in from each side and 8px up from the bottom. From 768px it sits at the top centre, as wide as its items.
- **Bidding:** from 768px, posters stand side by side in columns at least 224px wide, each poster filling its column, with the bid field under it. On a phone, each film is a row with a 128px poster beside its bid field. The save bar floats 8px above the menu on a phone and 24px from the bottom on a computer, so it stays in reach however long the week is. On a phone both bars are 52px tall, so the pair takes as little of the screen as the tap size allows.
- **Reveal:** one row per film. Posters are 148px wide from 768px and 128px on a phone. From 1024px the winning bids sit in three fixed columns, so amounts line up from film to film. Below that they stack as rows beside the poster, tiles left and names right.
- **Everything else:** Standings, League, account and commissioner pages use the same column, panels and hairlines, with no flip tiles.

On a phone the page keeps 96px clear at the bottom so the last row is never trapped under the menu.

### Named Rules
**The Poster First Rule.** The poster is the largest thing in its row. When space runs short, shrink the gaps and tiles before the poster.

**The Scroll Is Fine Rule.** Bigger posters mean the reveal scrolls. Never shrink them to fit a week on one screen.

**The Tall Enough To Tap Rule.** On a phone every button, input and menu item is at least 44px tall. This is set once for the whole theme; a new control gets it without asking.

## Elevation & Depth

Flat. Depth comes from lighter greys on black, with no shadows, glows or glass blur. On a phone the page fades to black behind the floating bars (a 96px fade at the bottom of the screen), so posters never show between the menu and the screen edge.

## Shapes

Round and soft, except the flip tiles.

- **Full pills:** the menu, its items, every button and badge.
- **Panels:** softly rounded (24px). The reveal board is a touch rounder (26.4px) and the save bar rounder still (31.2px); it is not a full pill because it grows a second line when a save is refused.
- **Posters:** 16.8px corners. The small 48px poster used in lists has 9.6px.
- **Inputs:** 12px corners.
- **Flip tiles:** nearly square (a tenth of the number's height), with a dark line across the middle.

The pill and panel corners are set once for the whole theme and override the stock components, so do not round a button or panel by hand.

## Components

### Buttons
- **Shape:** full pill.
- **Primary:** white with black text. The save button is the large one: bold 16px, 44px tall on a phone and 48px from 768px.
- **Hover / Focus:** hover dims the white to 80%. Keyboard focus adds a white edge and a 3px soft white ring.
- **Quiet:** a text-only button, such as the name that opens the name menu, shows a faint grey pill on hover.

### Badges
- **Style:** small pills, 12px text. White for "Open", grey for "Closed", outlined for "Pending", "Removed" and "Not open". A badge states a fact about a week or film; it is never amber.

### Panels
- **Corner Style:** 24px.
- **Background:** Board Charcoal on black with a faint 1px edge (white at 10%), no shadow. The reveal board has no edge.
- **Internal Padding:** 16px.
- **Use:** one subject per panel. Panels do not nest.

### Inputs
- **Style:** a light grey edge, a faintly lit inside, 12px corners. The bid field is 52px tall with a bold 20px right-aligned amount and a soft-white "$" inside its left edge.
- **Focus:** white edge and a 3px soft white ring.
- **Error:** the edge turns Error Coral and a sentence in Error Coral sits under the field. Over-budget totals in the save bar turn the same colour and say how much too much.

### Navigation
- **The menu:** a Bar-grey pill holding icon-and-label items. The page you are on is a white pill with black text; the others are slightly dimmed white and lighten on hover. Icons sit beside labels at every size. It holds the three places every player goes: This week, Standings, League.
- **The name menu:** your name in amber with "(you)", top right, opens a Field-grey menu: Your page, Password, Commissioner (the commissioner only), then Sign out under a hairline. Everything that belongs to one player lives here, so the menu pill is the same for everyone. From 768px a long name is cut short with an ellipsis before it can reach the pill.
- **Player names:** every name is an underlined link to that player's page, with extra tap room above and below. Yours is amber and followed by "(you)".

### Posters
- **With art:** a 2:3 picture with rounded corners, always beside the film's title, never under text.
- **Without art:** a Field-grey card of the same size and corners, with the film's title centred on it in bold Soft White. At the 48px list size there is no room for a title, so it shows a small film icon instead.

### Flip tiles (signature)
One character per tile, in Barlow Condensed, each tile split by a dark seam. A tile that changes falls over its seam in about a tenth of a second.

- **Countdown:** only the numbers are tiles; "days", "h" and "left" are plain bold text between them.
- **The reveal:** each winning amount starts with blank digits, spins, and settles from the left in under a second. Within a film the lowest winning bid turns first and the highest last. Films start one after another, and the whole board has landed in under five seconds however many films there are.
- **What waits for the tiles:** the winners' names, and the amber on your own amount, appear only when that amount has landed. The "Lost:" line appears after the film's last amount lands. The space for them is held from the start, so nothing jumps.
- **Once:** the reveal plays the first time a device shows that week. After that, and for anyone whose device asks for reduced motion, the final numbers are simply there.
- **Screen readers** hear the whole amount ("$11"), never single tiles.

## Do's and Don'ts

### Do:
- **Do** use flip tiles for exactly two things: the bidding countdown and the winning bids.
- **Do** play the reveal once per week per device, lowest winning bid to highest within each film, in under five seconds in total.
- **Do** hold names, amber and the "Lost:" line until their tiles have landed. Showing them early gives away the answer the tiles are about to reveal.
- **Do** show the final numbers at once, with no movement, to anyone whose device asks for reduced motion.
- **Do** give screen readers the whole amount ("$11"), never single tiles.
- **Do** show a film with no poster as a grey card of the same size with its title on it, or a small film icon at the 48px size.
- **Do** keep every button and input at least 44px tall on a phone, with a white ring when reached by keyboard.
- **Do** change a colour or corner in the theme's stylesheet, so every page moves together.

### Don't:
- **Don't** flip points, standings, money left or loading states. The flip stays special because it is rare.
- **Don't** use amber for anything but the signed-in player: not for selection, focus, warnings, winners or buttons.
- **Don't** colour a page or panel to match a poster.
- **Don't** put text over a poster's art.
- **Don't** add a second accent colour.
- **Don't** add shadows, glows or blur to lift something. Use the next grey up.
- **Don't** add a light theme.
