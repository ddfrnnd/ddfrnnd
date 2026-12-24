# ddfrnnd Portfolio

Personal design engineering portfolio and writing archive for Dede Fernanda (`ddfrnnd`), published in English and Indonesian.

## Language

**Locale**:
The language variant requested for a page, currently English (`en`) at the root path or Indonesian (`id`) under `/id`.
_Avoid_: Lang, translation mode

**Project Case Study**:
A portfolio entry describing a product, design, or engineering project, ordered by curation priority.
_Avoid_: Work item, portfolio card

**Blog Post**:
A published writing entry ordered newest first; entries marked as draft stay unpublished.
_Avoid_: Article, essay (when referring to the record)

**Localized Entry**:
A **Project Case Study** or **Blog Post** paired with its normalized slug (free of any locale prefix) for a given **Locale**.
_Avoid_: Translated wrapper, slug record

**Fallback Entry**:
An English **Project Case Study** or **Blog Post** served on an Indonesian **Locale** route when no Indonesian counterpart exists yet.
_Avoid_: Default item, missing translation

**Adjacent Pair**:
The immediate previous and next **Localized Entry** around a detail page in its **Locale**'s display order. For a **Blog Post**, previous means newer and next means older.
_Avoid_: Sibling, neighbor link

**Site Profile**:
The canonical identity record for the portfolio owner—name, role, contact links, disciplines, experience, and education—localized per **Locale** without duplicating structural facts.
_Avoid_: Config blob, bio data

**Discovery Feed**:
A machine-readable representation of the **Site Profile**, routes, **Project Case Study** list, and **Blog Post** archive published for crawlers, feed readers, and LLMs (`sitemap.xml`, `rss.xml`, `llms.txt`, `llms-full.txt`).
_Avoid_: SEO endpoint, static feed

**Sketch**:
A visitor drawing saved from the Drawboard, composed of a paper preset, stroke tuples within canvas bounds, an optional artist name, and creation date.
_Avoid_: Canvas payload, doodle row

**Owner Secret**:
A per-browser secret stored in an HttpOnly cookie and combined via HMAC with a **Sketch** ID to prove authorship for deletion without user accounts.
_Avoid_: Session token, auth cookie
