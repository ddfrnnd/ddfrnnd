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
