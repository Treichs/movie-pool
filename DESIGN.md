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
  panel-title:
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
    fontSize: "0.875rem"
    fontWeight: 600
  button-label:
    fontFamily: "Geist, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
  table-header:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.05em"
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
  base: "4px"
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
    typography: "{typography.button-label}"
    height: "48px"
    padding: "0 24px"
  button-primary-hover:
    backgroundColor: "rgb(255 255 255 / 0.8)"
  menu:
    backgroundColor: "{colors.bar}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "4px"
  menu-item-current:
    backgroundColor: "{colors.white}"
    textColor: "{colors.house-black}"
    rounded: "{rounded.pill}"
    height: "48px"
  save-bar:
    backgroundColor: "{colors.save-bar}"
    textColor: "{colors.white}"
    rounded: "{rounded.save-bar}"
    padding: "8px 8px 8px 24px"
  input:
    textColor: "{colors.white}"
    rounded: "{rounded.field}"
    typography: "{typography.body}"
    height: "48px"
    padding: "0 16px"
  bid-field:
    textColor: "{colors.white}"
    rounded: "{rounded.field}"
    height: "52px"
  panel:
    backgroundColor: "{colors.board-charcoal}"
    textColor: "{colors.white}"
    rounded: "{rounded.panel}"
    typography: "{typography.body}"
  dialog-backdrop:
    backgroundColor: "rgb(0 0 0 / 0.7)"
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
- **White**: titles, the main button, the selected menu item and week box, the keyboard focus ring.
- **Soft White**: secondary text. Nothing readable goes dimmer.

### Tertiary
- **Error Coral**: error text and the edge of a field that was refused. It is red-pink so it can never be mistaken for amber.

### Named Rules
**The Amber Means You Rule.** Amber never marks a button, link, warning, selection or winner. It always comes with the word "you", so colour never carries the meaning alone. Selected text is white on black for the same reason.

**The Sealed Rule.** Before a week closes, a film looks the same whether or not anyone else has bid. No colour, tile, count or movement may differ.

**The White Acts Rule.** The thing to press is white, and a panel has one white button at most. Because amber is taken, a newcomer reaches for it as the "brand" button colour; that breaks the first rule.

**The True Black Rule.** The page is pure black and its text pure white. This sets aside the design principles' section 4 (Color), which avoids both over large areas: posters glow against true black, as they do in a dark cinema. It covers the page and its text; panels stay Board Charcoal.

## Typography

**Text font:** Geist (with the system sans-serif as fallback).
**Flip font:** Barlow Condensed SemiBold, inside flip tiles only. Only that one weight is loaded.

**Character:** Plain, heavy titles beside narrow station-board numbers.

### Hierarchy
- **Page title** (700, 38px phone, 48px from 768px, line height 1.05, tight spacing): one per page.
- **Film title and panel title** (700, 20px).
- **Body** (400, 16px): everything people read, inside panels too.
- **Secondary** (400, 14px, Soft White): dates, facts about a film, the "Lost:" line.
- **Menu label** (600, 14px phone, 16px from 768px).
- **Table header** (500, 12px, Soft White, capitals): quieter than the numbers under it. 12px is the smallest text allowed.
- **Flip numbers** (600): winning bids 34px on a phone, 48px from 1024px, 60px from 1280px. Countdown 46px on a phone, 52px from 768px.

Numbers in lists and money totals use equal-width digits, so columns line up.

### Named Rules
**The One Title Rule.** A page has one large title. Sections below it use panel titles, never a second large one.

**The Four Weights Rule.** Each weight has one job. 400 is for reading. 500 is for labels, sub-headings, and the names and values in a list. 600 is for what you press, and the money you have left. 700 is for titles and the amount you bid.

**The Short Line Rule.** A sentence wraps at about 65 characters, however wide its panel is. The theme does this for descriptions; any other sentence uses `measure`.

## Layout

Content sits in one centred column, up to 1152px wide, with 24px side margins from 768px and 16px on a phone. Sections are 24px apart.

Every gap and inset is a multiple of 4px. The one exception is the 2px inset of the two bars on a phone, which fits a 48px target inside a 52px bar.

- **Top row:** the still Primary logo on the left and the name menu on the right. From 768px the menu pill sits between them, so the top of the page is one row.
- **Menu:** one floating pill, fixed in place. On a phone it spans the bottom of the screen, 16px in from each side and 8px up from the bottom. From 768px it sits at the top centre, as wide as its items.
- **Bidding:** from 768px, posters stand side by side in columns at least 224px wide, each poster filling its column, with the bid field under it. On a phone, each film is a row with a 128px poster beside its bid field. The save bar floats 8px above the menu on a phone and 24px from the bottom on a computer, so it stays in reach however long the week is. On a phone both bars are 52px tall until the save bar has more to say, so the pair takes as little of the screen as a 48px target allows.
- **Reveal:** one row per film. Posters are 148px wide from 768px and 128px on a phone. From 1024px the winning bids sit in three fixed columns, so amounts line up from film to film. Below that they stack as rows beside the poster, tiles left and names right.
- **Everything else:** Standings, League, account and commissioner pages use the same column, panels and hairlines, with no flip tiles.

On a phone the page keeps 96px clear at the bottom so the last row is never trapped under the menu.

### Named Rules
**The Poster First Rule.** The poster is the largest thing in its row. When space runs short, shrink the gaps and tiles before the poster.

**The Scroll Is Fine Rule.** Bigger posters mean the reveal scrolls. Never shrink them to fit a week on one screen.

**The Tall Enough To Tap Rule.** Every button, input and item in the menu pill is 48px tall at every width, because a tablet is wide and still touched. Anything else you can press takes a tap 44px tall, even when it looks smaller. The theme sets the height of buttons and inputs, so a new one gets it without asking. The one exception is a link inside a sentence or a list on one line, where a taller target would cover the line above.

## Elevation & Depth

Flat. Depth comes from lighter greys on black, with no shadows, glows or glass blur. On a phone the page fades to black behind the floating bars (a 96px fade at the bottom of the screen), so posters never show between the menu and the screen edge.

Behind a dialog the page dims to 30% and stays sharp. Menus and lists that drop down sit on the next grey up.

## Shapes

Round and soft, except the flip tiles.

- **Full pills:** the menu, its items, every button and badge.
- **Panels:** softly rounded (24px). The reveal board is a touch rounder (26.4px) and the save bar rounder still (31.2px); it is not a full pill because it grows taller: money held on other weeks adds a line ("$25 held on weeks 4 and 7"), and a refused save can add its sentence.
- **Posters:** 16.8px corners. The small 48px poster used in lists has 9.6px.
- **Inputs:** 12px corners.
- **Flip tiles:** nearly square (a tenth of the number's height), with a dark line across the middle.

The pill and panel corners are set once for the whole theme and override the stock components, so do not round a button or panel by hand.

## Components

### Buttons
- **Shape:** full pill.
- **Size:** 48px tall with 24px of padding each side, and a 600-weight 16px label. The same as an input, so the two line up in a row.
- **Primary:** white with black text.
- **Outlined:** the usual look for every other button, and always for one that repeats down a list.
- **Hover / Focus:** hover dims the white to 80%. Keyboard focus adds a white edge and a 3px soft white ring.
- **Quiet:** a text-only button, such as the name that opens the name menu, shows a faint grey pill on hover.

### Week box
- **Use:** one per week of the season, in a row above the title of This week. The row scrolls inside itself, never the page, and starts at the week on show.
- **Box:** a link 104px wide and at least 84px tall, with the poster's 16.8px corners, a faint 1px edge (white at 10%), 12px of padding each side and 8px above and below. Boxes are 8px apart. "Week 2" in 600-weight 16px, then two 14px lines: the close date or "Closed", and a note.
- **Note:** "No films yet", "No bids" or "$20 bid" while open; "Results" or "No films" once closed. For the commissioner, a closed week that still needs a score reads "To score" from the Monday after its weekend. An open week's note counts only your own bids, so it keeps the Sealed Rule.
- **States:** Board Charcoal with a white week number and Soft White lines, Field grey on hover. The week on show is white with black text. Keyboard focus adds a white edge and a 3px soft white ring. While a chosen week is on its way, the loader sits on its date line.
- **Scroll buttons:** from 768px, a round 48px button with a 20px chevron, only while there is more row on its side. Save Bar grey with a Field Edge outline, because an outlined button would be see-through over a box. It lies over the end of the row, and from 1280px stands 8px outside it, in the side margin. A phone swipes instead.

### Commissioner's controls
- **Style:** quiet links on the closing line, one Add row above the films, a three-dot menu per film, and one panel under the week's title for adding films or entering scores. Only the commissioner sees them.

### Badges
- **Style:** small pills, 12px text. White for "Open", grey for "Closed", outlined for "Pending" and "Removed". A badge states a fact about a week or film; it is never amber.
- **No dot:** this sets aside the design principles' section 11 (Table presentation), which pairs a status with a coloured dot. The word already says it, and a second colour would compete with amber. It covers every badge.

### Panels
- **Corner Style:** 24px.
- **Background:** Board Charcoal on black with a faint 1px edge (white at 10%), no shadow. The reveal board has no edge.
- **Internal Padding:** 16px.
- **Use:** one subject per panel. Panels do not nest.

### Tables
- **Header:** one line in the table header style. Amounts and their headers align right.
- **Rows:** at least 44px tall, so the link in one row never overlaps the next, with a hairline between them and no other lines.

### Inputs
- **Style:** a light grey edge, a faintly lit inside, 12px corners, 48px tall with 16px text. The label sits above and stays there; a hint or an error sits below.
- **Bid field:** 52px tall, with a bold 20px right-aligned amount and a soft-white "$" inside its left edge. This sets aside the design principles' section 7 (Field specification), which makes every field 48px: a bid is the main thing people come to do. It covers the bid field only.
- **Focus:** white edge and a 3px soft white ring.
- **Error:** the edge turns Error Coral at full strength and a sentence in Error Coral sits under the field, saying how to fix it.
- **When a field is checked:** when you leave it, never while you are still typing. An empty field waits for the save, so passing through one is not a mistake. The error goes as soon as the answer is right. Saving checks everything again. Sign-in is the exception: it checks only when you press its button.
- **Over budget:** the total in the save bar turns the same colour and says how much too much.

### Navigation
- **The menu:** a Bar-grey pill holding icon-and-label items. The page you are on is a white pill with black text; the others are slightly dimmed white and lighten on hover. Icons sit beside labels at every size. It holds the three places every player goes: This week, Standings, League.
- **The name menu:** your name in amber with "(you)", top right, opens a Field-grey menu: Your page, Password, Commissioner (the commissioner only), then Sign out under a hairline. Everything that belongs to one player lives here, so the menu pill is the same for everyone. From 768px a long name is cut short with an ellipsis before it can reach the pill.
- **Player names:** every name is an underlined link to that player's page, with extra tap room above and below that takes up no space on the page. Yours is amber and followed by "(you)".

### Overlays
Use the quietest one that does the job.

- **Toast:** confirms something that worked, or reports a failure with no field to sit under.
- **Menu:** a short list of places to go or things to do, opened from a button.
- **Dialog:** a yes or no before something that can't be undone, one choice that needs explaining first, such as the week a film moves to, or one setting changed in place, such as when a week closes. It names what will happen, and its buttons say the action, never "OK".

### Loading
- **Page:** grey shapes where the content will land, in the same sizes, so little moves when it arrives. A title that never changes shows at once.
- **Sealed:** the shapes are the same for every player and every week. They never depend on what was bid, so they can't hint at it.
- **Button:** the loader beside the label, and the button can't be pressed twice.
- **The loader:** the logo's mark, with light passing between its two halves. It fades and never flips, so it is the same with reduced motion.

### Posters
- **With art:** a 2:3 picture with rounded corners, always beside the film's title, never under text.
- **Without art:** a Field-grey card of the same size and corners, with the film's title centred on it in bold Soft White. At the 48px list size there is no room for a title, so it shows a small film icon instead.

### Logo
One tile caught mid-flip: the top half of an M over the bottom half of a P, for Movie and Pool. The name beside it is Geist Bold.

- **Primary:** the mark, then the name. The first choice wherever there is width.
- **Secondary:** the mark above the name, for a narrow or square space.
- **Simple:** the name alone, where the mark would be too small to read or is already on screen.
- **Mark:** the tile alone, where the name is already close by. On a black square it is the home-screen icon.
- **Favicon:** the mark redrawn larger in its square, so it stays readable in a browser tab at 16px.
- **Colours:** white over Soft White, on black. Never amber, because amber means you.
- **Space and size:** keep half the mark's height clear on every side, or a capital letter's height around Simple. Primary is at least 144px wide, Secondary and Simple 100px, and the Mark 24px tall; below that, use the Favicon drawing.
- **Flipping versions:** every version except the Favicon has one. It turns once, from M to P, and stops on the still drawing. With reduced motion it is simply still. It needs a black background, and it stays off any page that plays the reveal. The sign-in page plays Primary's.

### Flip tiles (signature)
One character per tile, in Barlow Condensed, each tile split by a dark seam. A tile that changes falls over its seam in about a tenth of a second.

- **Countdown:** only the numbers are tiles; "days", "h" and "left" are plain bold text between them.
- **The reveal:** each winning amount starts with blank digits, spins, and settles from the left in under a second. Within a film the lowest winning bid turns first and the highest last. Films start one after another, and the whole board has landed in under five seconds however many films there are.
- **What waits for the tiles:** the winners' names, and the amber on your own amount, appear only when that amount has landed. The "Lost:" line appears after the film's last amount lands. The space for them is held from the start, so nothing jumps.
- **Once:** the reveal plays the first time a device shows that week. After that, and for anyone whose device asks for reduced motion, the final numbers are simply there.
- **Screen readers** hear the whole amount ("$11"), never single tiles.

### Wording
- Say what happened and what to do next: "This page didn't load. Try again in a minute."
- Buttons start with a verb and name the thing: "Save bids", not "Submit".
- One name per thing on every page. A week is "Open" or "Closed".
- Sentence case. Only a table header is in capitals.

## Do's and Don'ts

### Do:
- **Do** use flip tiles for exactly two things: the bidding countdown and the winning bids.
- **Do** play the reveal once per week per device, lowest winning bid to highest within each film, in under five seconds in total.
- **Do** hold names, amber and the "Lost:" line until their tiles have landed. Showing them early gives away the answer the tiles are about to reveal.
- **Do** show the final numbers at once, with no movement, to anyone whose device asks for reduced motion.
- **Do** give screen readers the whole amount ("$11"), never single tiles.
- **Do** show a film with no poster as a grey card of the same size with its title on it, or a small film icon at the 48px size.
- **Do** keep every button and input 48px tall at every width, with a white ring when reached by keyboard.
- **Do** change a colour, size or corner in the theme's stylesheet, so every page moves together.

### Don't:
- **Don't** flip points, standings, money left or loading states. The flip stays special because it is rare.
- **Don't** use amber for anything but the signed-in player: not for selection, focus, warnings, winners or buttons.
- **Don't** colour a page or panel to match a poster.
- **Don't** put text over a poster's art.
- **Don't** add a second accent colour.
- **Don't** add shadows, glows or blur to lift something. Use the next grey up.
- **Don't** add a light theme.
