# Changelog

All notable changes to The Knowledge Press: The Family are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.1] - 2026-12-29

### Security

- **The web dev server answers this computer only.** `npm run dev` and
  `make web-dev` no longer listen on the network. To try the orchard on a
  phone or iPad, use `npm run dev:lan` or `make web-dev-lan`.

### Fixed

- **The GEDCOM record lines in the reader carry their own numbers.** When a
  line that names a living person was left out, every line after it was
  numbered too low. The reader now uses the numbers that genealogy-kg 0.11.0
  and later export; for an older export with a line left out, it shows the
  lines without numbers.

## [0.3.0] - 2026-12-22

### Added

- **A Flux-Frontiers fleet mark.** The drop line from The Family's own
  logo, two spouses, a drop line and their children, redrawn in the
  fleet's Art Techno style, with the tagline SURNAMES . LINES . PEOPLE. It
  names the project wherever the fleet's other marks appear; the logo, the
  app icon and the seal are unchanged. `scripts/build_logo.py` draws the
  mark, a 64 px icon and a banner as SVG under `assets/` and writes the
  PNGs.
- **The year slider.** The orchard as it stood in any year from the
  family's first to today, with play and pause. A person's leaves appear
  at their birth and turn autumn and thin out after their death; a line's
  tree stands from its founding and a marriage arc from its marriage. Its
  wood grows in limb by limb as its people are born, and the sky turns to
  the slider's year. **Watch it grow** on a line's card plays the slider
  at its tree and reads each recorded birth: name, birth and death. A
  missing birth year is estimated from the dated people around the person,
  and estimated people are drawn half-transparent. Living people never get
  a year and appear only at **Today**. The record reader notes "not yet
  born" or "died" from recorded years only. `?year=1750` opens at a year.

### Fixed

- **A death recorded before the birth is ignored.** A slip such as 0074
  for 1674 no longer stretches a family's span back to AD 74.

### Security

- **vite 8.3.7** (was 8.3.6) for a critical advisory against 8.3.0-8.3.6:
  anyone on the network could run code on a computer with the dev server
  open to it, and `npm run dev` opens it. The floor in `web/package.json`
  is now `^8.3.7`. Run `npm ci` in `web/` in every checkout. The built site
  is not affected.

## [0.2.0] - 2026-11-08

### Added

- **The home tree opens the home person's record.** Clicking the trunk of
  the home tree at the hub opens the home person's record in the reader.
  When the home person's own line is not planted, it lists every line as
  before. Clicking the plaque in front of the tree shows the plaque at
  reading size, as the grove signs do. The plaque text and the orchard
  guide say so.

### Changed

- The web lock is refreshed to the newest versions the existing ranges
  allow (React 19.2.9, three 0.186.1, Vite 8.3.6, zustand 5.1.0, Tailwind
  4.3.5). No floor changed.

### Fixed

- **The ring tour leaves a grove at a drive.** Started from a tree, the
  guided tour crawled toward the ring, held to the slow pace meant for
  drifting off the road, and then braked in the middle of the grove to face
  the grove's sign from well off the road. It now drives to the ring at full
  tour speed, skips the stop for the grove it set out from, and pulls up at
  the next grove on the road. Ported from The Forest (knowledge_press #82).

## [0.1.0] - 2026-10-29

### Added

- A logo, `logo.svg`, in the README: an hourglass home tree inside the
  orchard's ring roads, its people colored by generation, and a pedigree
  under the title. In the same style as The Disulfides' logo.

- A GitHub Pages deploy of the orchard at
  https://flux-frontiers.github.io/kpress_family/, with a user guide
  (`docs/`, `mkdocs.yml`) built into `/docs/` beside it, as knowledge_press
  publishes its forest. The Web workflow reads the families from
  `families.tar.gz` on the draft `family-data` release, which
  `make families-publish` fills with the public demo families only
  (`PUBLIC_FAMILIES`: the Kennedys, the Tudors, George Washington's family).
  The start screen, the settings dialog and About link to the guide.
  `make docs-install`, `make docs` and `make docs-serve` build it locally.

- The web orchard, read from `genkg export-web` families in
  `web/public/families/`: one grove per surname, one tree per family line,
  each tree's wood the line's parent-to-child links, with married-in
  spouses as twigs.
- The home tree at the hub: one person's full hourglass, descendants as the
  crown and ancestors as roots under a glass floor over a lit pit.
  `?focal=<id>` picks the person; otherwise the fullest hourglass is used.
- "Show ancestors" on the hub card turns the home tree over: the focal
  person at the trunk and their ancestors rising as the crown, so they can
  be seen from the ground and not only through the glass.
- Marriages between lines as gold arcs in the god's-eye view.
- The record reader: a line's people, one page each, with relatives as
  links; living people show only that their details are withheld.
- The lantern search over names, birthplaces and years.
- The guided tour, which visits the groves in the order their families
  began and ends at the home tree.
- The album, with ranks: Reader, Clerk, Registrar, Archivist and Keeper of
  the Line.
- The cart carries each line in the album as a family album: a landscape
  volume bound in its grove's color, with brass corners, stacked in the bed.
- Schematic mode (V, or Settings): every tree drawn as a family diagram, each
  person a bead colored by generation and shaped by sex, straight barked
  limbs, brass marriage bars, and names over the nearest tree; living people
  are gray and unnamed. Tapping a bead opens that person's record. A
  couple's names sit one above and one below, and the beads glow faintly in
  their own colors so the diagram reads at night.
- "Make this the home tree" in the record reader regrows the orchard around
  that person and remembers the choice; `?focal=` still overrides it.
- New visitors start in the high view. Parked by a tall tree, the home tree
  too, either chase camera backs off and tilts up until the crown fits with
  the cart still in view.
- Several families: a choice on the start screen and `?family=`, each with
  its own album, groves visited and home person, and a home person of its
  own by default. `make family FAMILY=<slug>` adds one; `make demos` builds
  the Kennedys, the Tudors and George Washington's family from
  genealogy_kg's corpus, all with the living-person filter on, and the Lord
  of the Rings (home: Frodo) and the Simpsons (home: Bart).
- Each grove's stop plaza carries a monogram of its surname's initial in a
  script face (Pinyon Script), from one shared atlas, each letter centered
  on its ink rather than its advance box; the band and disc are geometry,
  so the marks cost one texture however many groves there are.
- The home person marked on their own line's tree out on the rings: the
  wood from the ground up to them gilded and a lantern where they are (in
  the schematic, the gold follows its straight limbs); their grove's
  signpost reads "the home line", a house marks it on the minimap, and the
  tour's card says so at its stop.
- Name plates over the people of the tree nearest the cart, in the wood view
  as in the schematic: the wooden trees grow from the same layout the
  schematic's beads come from, so one component hangs the plates in either.
  A "Name plates" setting (N) turns them off.
- The settings card opens at its top. It focused its "Back to the orchard"
  button on opening, at the bottom, and on a phone that scrolled the card
  down to it.
- One card per tour stop. On the ring, a passing tree's card no longer pops
  up on its own, and the stop's "On the ring" card carries the actions
  itself: add the line to the album and open its records, or browse the
  grove's lines. Before, the line card showed as the cart slowed, the grove
  card replaced it once stopped, and the line card came back on leaving.
- Rounded curbs where a spoke meets a ring, in place of the 3 m paved disc
  that covered every crossing: a 2 m fillet on each corner, the two inside
  ones at the outer ring's T. The tour's turns stay on the brick, tested
  wheel by wheel.
- Four spokes from the hub, reserved as lanes when the inner tier is seated,
  one before the grove nearest each quarter bearing, so they come out even.
  Before, a spoke took any gap that happened to clear 2 m, and the groves
  are seated 4 m apart, so which gaps passed was chance and all of a
  family's spokes could fall in one half of the wheel.
- Signpost faces have textures only within 70 m of the cart, and the species
  plates are shared across signs: a family's sign memory is bounded by what
  stands near you, not by its size. A board that comes into reach gets a
  fresh material, since one that merely gains a map keeps its old shader.
- Names written in capitals (the old GEDCOM way of marking a surname) read
  in title case; roman numerals stay.
- Privacy tests over the committed fixtures and git.

### Removed

- From the copy of The Knowledge Press: The Forest: the book catalog and
  reader, moots, diaries, the stoic quest, the space-colonization grower,
  the Flame of Knowledge, four wind sculptures, the compass rose and the
  Forest's feature backlog (`web/FEATURES.md`). See `PROVENANCE.md`.
