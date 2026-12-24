---
name: The Movie Pool
description: Big posters on black, with a flip board for the two moments the whole group waits for.
---
<!-- SEED: established with the user before implementation; re-run /impeccable document once there's code to capture the actual tokens and components. -->

# Design System: The Movie Pool

## Overview

**Creative North Star: "The Reveal Board"**

The app looks like Apple TV at night: a black screen, large bold titles, and film posters that supply nearly all the colour. One idea gives it character. When something happens to everyone at once, the numbers turn over on a flip board, like the departures board in a train station.

Everything before the reveal stays calm, so the reveal is the one time the app performs.

**Key Characteristics:**
- Black background, posters as the colour
- One floating menu: top on a computer, bottom on a phone
- Flip tiles for the countdown and the winning bids only
- Amber always means you

## Colors

Restrained: neutrals plus one accent. The app is always dark, because it is a place to look at posters.

### Primary
- **Marquee Amber** (#FFB930): your name and your bids, once bids are open. Nothing else.

### Neutral
- **House Black** (#000000): the page.
- **Board Charcoal** (#17181B): the board and other grouped panels.
- **Field** (#232428): inside an input, with a visible edge (#7E818B).
- **Bar** (#3A3C42): the floating menu. The save bar is one step darker (#2B2D32).
- **Tile** (#3B3D43 over #303238): the two halves of a flip tile.
- **Hairline** (#303238): the line between films.
- **White** (#FFFFFF): titles, the main button, the selected menu item.
- **Soft White** (#B4B6BE): secondary text. Nothing readable goes dimmer.

Error colour: [to be resolved during implementation]. It must be clearly different from amber.

### Named Rules
**The Amber Means You Rule.** Amber never marks a button, link, warning or winner. It always comes with the word "You", so colour never carries the meaning alone.

**The Sealed Rule.** Before a week closes, a film looks the same whether or not anyone else has bid. No colour, tile, count or movement may differ.

## Typography

**Text font:** Geist, already in the app.
**Flip font:** Barlow Condensed SemiBold, inside flip tiles only.

**Character:** Plain, heavy titles beside narrow station-board numbers.

### Hierarchy
- **Page title** (700, 48px computer, 38px phone): one per page.
- **Film title** (700, 22px computer, 20px phone).
- **Body** (400, 16px).
- **Secondary** (400, 14 to 15px): dates, losing bids. Menu labels on a phone are 12px, the smallest text allowed.
- **Flip numbers** (600, 60px computer, 34px phone; countdown 52px and 46px).

Numbers in lists use equal-width digits, so columns line up.

## Layout

Content sits in one centred column, up to 1168px wide, with 24px side margins on a computer and 16px on a phone.

- **Bidding:** on a computer, posters stand side by side about 260px wide with the bid under each. On a phone, each film is a row with a 128px poster beside its bid.
- **Reveal:** one board, one row per film. Posters are 148px wide on a computer and 128px on a phone. On a phone the three winning bids stack beside the poster.
- **Everything else:** Standings, League, account and commissioner pages use the same column, panels and lines, with no flip tiles.

### Named Rules
**The Poster First Rule.** The poster is the largest thing in its row. When space runs short, shrink the gaps and tiles before the poster.

**The Scroll Is Fine Rule.** Bigger posters mean the reveal scrolls. Never shrink them to fit a week on one screen.

## Elevation & Depth

Flat. Depth comes from lighter greys on black, with no shadows, glows or glass blur. On a phone, the page fades to black behind the floating bars so posters never show between them.

## Shapes

Round and soft, except the flip tiles. Bars and buttons are full pills, panels have 24px corners, and posters and inputs have 12px corners. Flip tiles are nearly square, with a dark line across the middle.

## Do's and Don'ts

### Do:
- **Do** use flip tiles for exactly two things: the bidding countdown and the winning bids.
- **Do** play the reveal once, lowest winning bid to highest within each film, in under five seconds in total.
- **Do** show the final numbers at once, with no movement, to anyone whose device asks for reduced motion.
- **Do** give screen readers the whole amount ("$11"), never single tiles.
- **Do** show a film with no poster as a charcoal card of the same size with its title on it.
- **Do** make every control at least 44px tall, with a white outline when reached by keyboard.

### Don't:
- **Don't** flip points, standings, money left or loading states. The flip stays special because it is rare.
- **Don't** colour a page or panel to match a poster.
- **Don't** put text over a poster.
- **Don't** add a second accent colour.
