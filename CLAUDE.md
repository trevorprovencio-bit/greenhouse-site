# Greenhouse website: notes for Claude

A static site, with no framework and no build step. The pages came from design comps, so most styling is inline `style=""` attributes. Moving repeated inline styles into `css/site.css` as classes is welcome, as long as each page looks the same afterwards.

## Brand
- **Colors (use only these):**
  - vermilion `#F03B1F`
  - forest `#1C4A46` (main text and buttons)
  - lime `#7FCB2B`
  - charcoal `#393536`
  - bone `#F2F0ED` (page background)
  - blush `#ECCCC4`
  - mist `#E0E0E0`
  - white
- **Fonts:** set once as variables at the top of `css/site.css`, and used everywhere through `var(--gh-display)` and `var(--gh-text)`.
  - Display headings (`--gh-display`): Source Material from Wabi Sabi Type Shop is the chosen face. Londrina Solid stands in until it is licensed. Headlines are set in capitals by a rule at the top of `css/site.css`; pull quotes and FAQ questions stay in sentence case.
  - Labels, buttons and body text (`--gh-text`): Karla. Labels and buttons use weight 600, uppercase.
  - Source Material's license forbids putting the font file in a public GitHub repo. Don't commit it while this repo is public.
  - DIN Pro and Trade Gothic were considered earlier and have no web license. Don't add those font files.
- **Buttons:**
  - Base: min-height 48px; the text face at weight 600 and 13px; letter-spacing 0.14em; uppercase.
  - Primary: forest fill.
  - Outline: forest border, 1.5px.
  - On dark backgrounds: lime fill with charcoal text, or a white outline.
- **Copy voice:** plain, warm and specific. Say "Book with Dre", not "Book". Avoid filler like "community-focused".

## State of the build
- Every page works from phone to desktop. Below 900px, the nav collapses into a `details.gh-menu` panel and a sticky bottom bar (`.gh-mbar`) shows Book / Text the shop. Artist card grids (`.gh-artists`) go two across on phones.
- Every page has its SEO `<title>` and meta description.

## Booking panel (`js/booking.js`, `css/booking.css`)
- Any element with `data-book` opens it, and its `href` (`book.html`) stays as the fallback when the script doesn't run:
  - `data-book=""` opens the start screen (hair or tattoo).
  - `data-book="hair"` opens the hair questions.
  - `data-book="tattoo"` opens the tattoo questions.
  - `data-book="request:chuck"` opens the tattoo request form with that artist picked. The other values are `sky` and `lauren`.
  - Opening `any-page.html#book` opens the panel on load.
- Hair sends people to each stylist's own booking page. Those links are in the `ARTISTS` settings at the top of `booking.js`.
- Tattoo requests from Chuck, Sky and Lauren come in through the request form. Floyd books through Instagram messages.
- **Where requests go:** `REQUEST_ENDPOINT` at the top of `booking.js`.
  - While it's empty, the request opens in the visitor's email app, addressed to info@greenhouseavl.com.
  - Paste a form endpoint that accepts JSON, such as Formspree, and requests post there instead and show "Request sent".
- The panel is styled under `.ghb`, so page styles don't leak into it.

## Forms (`js/forms.js`)
- The contact form (`book.html`), the guest-spot form and the newsletter sign-up (`art.html`) all check their required fields and show a status line.
- **Where they go:** with no backend yet, they open the visitor's email app addressed to info@greenhouseavl.com. Set `FORM_ENDPOINT` to post to a form service instead.

## Buttons
- Every button carries `gh-btn` plus a variant: `--primary`, `--outline`, `--outline-light` or `--lime`. Hover and press states live in `css/site.css`.
- Use the same classes on new buttons.

## Where the links came from
- Artist Instagram and booking links were taken from greenhouseavl.com (the current site) on Nov 8, 2026.
- The Academy "Reserve a spot" buttons point to the class product pages on the current site. They will break when that site is replaced, unless class sign-up moves somewhere else.

## Links still missing (left as `href="#"`)
- **Sam's Instagram:** the current site splits the link between @doeshairforfood and @macktomrell. Until Sam confirms, his Instagram icon (homepage) and "See Sam's work" link (hair page) are left out.

## Waiting on Dre and Chuck (don't guess these)
- Walk-in policy, separately for hair and for tattoo.
- Hours and open days.
- Whether Sky goes by "Sky" or "Bianca", and Valerie by "Val" or "Valerie".
- The cosmetic tattoo service upstairs.
- Artist specialties. The booking panel's "best match" uses Dre for cuts, Caitlin for curls, and Sam, Mary-Kate and Valerie for color.
- Which booking page is the real one: `book.html` or `book-online.html`.
- How FAQ pricing works.
- Where tattoo requests should land: an email inbox or a form service.

## Booking prototype (branch `booking-prototype`)
- `schedule-prototype.html`, with `css/schedule-prototype.css` and `js/schedule-prototype.js`, is a clickable mock-up of a Greenhouse-owned booking system. No page on the site links to it.
- It runs in the browser on sample data kept in `localStorage`. There is no server, login, payment or messaging.
- "Signed in as" in the top bar switches between a client, an artist and an owner (Dre or Chuck).
- Real: artist names and photos, Dre's services and prices, and the $100 tattoo deposit. Everything else is placeholder, including other services, appointment lengths, working hours and the hair deposit.
- To view it, run `python3 -m http.server 8766` in this folder and open `http://localhost:8766/schedule-prototype.html`.
- The plan, if it goes ahead: backend and Postgres on Render, Stripe for deposits, and a pilot with one artist first.

## Font comparison pages (`design/`)
- `design/font-options.html` was the first round, which was rejected. `design/font-options-2.html` is the round Source Material was picked from.
