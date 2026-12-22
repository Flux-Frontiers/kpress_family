# Release Notes -- v0.3.0

> Released: 2026-12-22

The orchard now has a year slider. It shows the family's trees as they stood
in any year from the first recorded one to today, and it can play the years
so the orchard grows as you watch. The orchard is published at
https://flux-frontiers.github.io/kpress_family/ and its user guide at
https://flux-frontiers.github.io/kpress_family/docs/.

## What changed

**The year slider.** Open it from the toolbar, or from the menu on a phone,
and drag it to a year or press play. A person's leaves appear at their birth,
and after their death they turn autumn colors and thin out. A line's tree
stands from its founding, its limbs grow in as its people are born, and
marriage arcs appear with the marriages. The sky turns to the slider's year.
A link ending in `?year=1750` opens the orchard at that year.

**Watch a line grow.** "Watch it grow" on a line's card parks you at its tree
and plays the slider from the line's first recorded birth, pausing at each
one to show the name, birth and death.

**Estimated years and living people.** A missing birth year is estimated from
the dated people around the person, and estimated people are drawn
half-transparent. A living person never gets a year, not even an estimated
one, and appears only when the slider reaches Today.

**A date fix.** A death recorded before the birth, such as 0074 for 1674, no
longer stretches a family's span back to AD 74.

**A security update for developers.** Vite is now 8.3.7. Versions 8.3.0 to
8.3.6 let anyone who could reach the dev server run code on the computer
running it. The published orchard was not affected.

**A project mark.** The Family has a mark, an icon and a banner in the style
of the other Flux-Frontiers projects. The logo is unchanged.

## Upgrading

If you run the orchard from a checkout, run `npm ci` in `web/` to get the
Vite fix. Exported families work as they are and need no rebuild.

---

_Full changelog: [CHANGELOG.md](CHANGELOG.md)_
