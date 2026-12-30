# Release Notes -- v0.3.1

> Released: 2026-12-29

This release corrects the line numbers in the record reader and closes the
development server to the network. The orchard is published at
https://flux-frontiers.github.io/kpress_family/ and its user guide at
https://flux-frontiers.github.io/kpress_family/docs/.

## What changed

**Record lines carry their own numbers.** The reader shows a person's record
as numbered lines from the family's GEDCOM file. When a line that names a
living person was left out, every line after it was numbered too low. The
reader now shows each line's own number when the family was exported with
genealogy-kg 0.11.0 or later. For an older export with a line left out, it
shows the lines without numbers.

**The development server answers this computer only.** `npm run dev` and
`make web-dev` no longer listen on the network. The published orchard is not
affected.

## Upgrading

Nothing to do to read the published orchard. To get line numbers in your own
family's records, export it again with genealogy-kg 0.11.0 or later. To try
the orchard on a phone or iPad from your own computer, use `npm run dev:lan`
or `make web-dev-lan`.

---

_Full changelog: [CHANGELOG.md](CHANGELOG.md)_
