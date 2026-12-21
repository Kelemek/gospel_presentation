# Bible & Scripture System

Complete guide to Bible translations, caching, and scripture retrieval.

## Supported Translations

| Translation | Source | Notes |
|-------------|--------|-------|
| **ESV** | ESV API | Cached in `scripture_cache`, 500-verse LRU cap |
| **KJV** | [API.Bible](https://rest.api.bible) | Cached in `scripture_cache`; requires `API_BIBLE_BIBLE_ID_KJV` |
| **NASB** | API.Bible | Same pattern as KJV |
| **LSB** | API.Bible | Same pattern as KJV |
| **NIV** | API.Bible | Same pattern as KJV |
| **NLT** | API.Bible | Same pattern as KJV |
| **CSB** | API.Bible | Same pattern as KJV |

## Presentation menu (readers)

On gospel **profile** pages (`[slug]`), the slide-out **Menu** includes a **Bible Translation** control inside **Settings**, the last row of `TableOfContents` (`MenuSettingsDropdown`, `data-tour="toc-bible-translation"`)—a button that opens a list of versions, same pattern as **Text size**. The listed versions match **admin-enabled** translations; the visitor’s choice is stored for that browser and drives scripture modals and quoted text on presentation routes. **Help → Tutorials → Bible translation** runs a short driver.js tour (`runBibleTranslationFeatureTour` in `profileHelpTours.ts`) that prefetches `/api/translations/enabled` and **lists every enabled translation by name** in the popover (same order and labels as the menu list). **Help → Tutorials → Bible Reader** tours **ScriptureModal** from the first blue scripture card (mid-tour **Reader display**: long-press, verse numbers and red letter toggles on John 14:6, then return to your card), **Compare**, verse/chapter, next/previous, optional **Pin** `scripture-modal-pin-color`, closes the reader after a sample pin is set, spotlights the per-color 📌 control on the highlighted card (`data-tour="scripture-progress-unpin"` on `GospelSection`, explained only—no automatic unpin), then the bottom-of-menu **Pinned passages** / **Clear pinned passages** block (`runScriptureModalFeatureTour`; `ProfileContent` `data-tour="toc-verse-pins"` / `toc-reset-progress`). **Help → Tutorials → Greek and Hebrew word study** (`runWordStudyFeatureTour`) covers the toolbar **Greek** / **Hebrew** / **Aramaic** control, word chips, and lexicon sheet (included in **Full walkthrough** after Bible Reader). On **narrow viewports** (≤767px), driver.js uses **bottom**/center popover placement, larger **stage**/**popover** spacing, and **scrollIntoView** + refresh so the spotlighted card stays visible. On devices with **non-zero safe-area insets** (`viewport-fit=cover`), tutorial popovers avoid unconditional CSS margins; a **conditional translate** nudges the popover only when it would overlap the notch or home indicator (`applyProfileHelpTourPopoverSafeAreaNudge` in `profileHelpTours.ts`).

When a visitor opens **ScriptureModal** from a profile (blue scripture card **or** an inline reference in subsection HTML—typical for Spurgeon sermons, where refs are not duplicated onto `scriptureReferences` cards), up to **five open passage tabs** appear in a row **below the toolbar** whenever at least one passage is open (`ScriptureModalTabs` / `OpenItemTabBar`; `data-tour="scripture-modal-tabs"`). With **one** tab, the bar still shows (centered reference label, **search** spyglass, no **close** (×)—same pattern as resource tabs). Tab labels show the **full reference** (book and chapter:verse as separate spans) and the row **scrolls horizontally** when tabs exceed the viewport (hidden scrollbar; **desktop** click-and-drag, mouse wheel over the row, **Shift+wheel**, or trackpad horizontal swipe; **mobile** touch swipe). The **active** tab includes a **search** (spyglass) control (`data-tour="scripture-modal-search"`) left of **close** (×): it toggles a slide-down **in-passage search** panel (`ScriptureModalInPageSearch`, same engine as profile in-page search in [`profileResourceInPageSearch.ts`](../gospel-admin/src/lib/profileResourceInPageSearch.ts)) that finds text in the visible passage pane (verse/chapter HTML, compare columns, attribution; matches after **three** characters, debounced ~250ms), highlights the **active** match, shows **N of M** with **previous / next**, and scrolls inside the modal scroll area (not the profile page). Tabs use stable left-to-right order in **`scriptureTabs`** (same v3 storage key as **History**, separate from the **Scriptures** section in that menu). Opening a **new** passage adds a tab and **scrolls that tab into view** (label and **close** (×) visible); switching an existing tab does not re-scroll. **Close** (×) removes a tab from the bar only (**History** unchanged). Each tab remembers the **Bible translation**, **Compare** selection, and **verse vs chapter** pane in use when that passage was last viewed; switching tabs restores those settings independently (translation is also included in cross-profile tab links via `translation=` in the URL). A compact **where you are** strip appears between the tabs and the scrollable verse area: **major section** title, then **subsection** when the anchor is below the section heading (indented with a left rule), and—when the anchor is a **nested** block—a further line for the nested title with **deeper indent**.

Inline detection ([`injectGospelInlineMarkersInHtml.ts`](../gospel-admin/src/lib/injectGospelInlineMarkersInHtml.ts), shared regex in [`scriptureReferenceNormalize.ts`](../gospel-admin/src/lib/scriptureReferenceNormalize.ts)) includes **chapter-only** refs (`Jude 15`, `1 Corinthians 15`), CCEL spacing quirks (`John 5: 28,29`), and list continuations after a semicolon (`Psalms 5:4 ; 50:1-3` reuses the book; `; 18:30` after `Matthew 3:12`). Stored CCEL text is normalized with `npm run normalize-scripture-refs`. Titles are resolved from `sections` using the same anchor ids as the TOC (`section-…`, `section-…-…`, `section-…-…-…`); when a matching scripture *card* exists, that path is preferred. Text is plain (HTML stripped the same way as the TOC). The strip uses `data-tour="scripture-modal-context"` for optional tour spotlighting; it is omitted when anchors cannot be resolved (e.g. `modal-view` fallback). The toolbar uses a single **Verse / Chapter** toggle (`data-tour="scripture-modal-verse-chapter-toggle`): it shows **Chapter** while you are on the verse view (tap to load chapter context) and **Verse** while chapter context is shown (tap to return); the control keeps a **fixed width** so the label does not shift. **Long-press** the passage text to open **Reader display**: toggle **Verse numbers** and **Words of Christ** (red letter for Jesus’ words when the translation provides it; preferences persist on this device in `scriptureVerseNumbersPreference.ts` / `scriptureWordsOfChristPreference.ts`). ESV and API.Bible-backed translations store **plain** passage text in `scripture_cache.text` (unchanged for legacy clients) and optional red-letter markup in `scripture_cache.woc_text` (`scriptureWordsOfChristMarkup.ts`, ESV HTML via `esvPassageHtmlToText.ts`). `GET /api/scripture` always returns plain `text`; when the reader sends `wocMarkup=1`, the response also includes `wordsOfChristText` for **ScriptureModal** (`scriptureApiQuery.ts`). In **chapter** view, blue **verse numbers** open a **floating verse picker** (same position as Listen controls): tap verses in the chapter or in the picker grid to select one verse or a range, then tap **Read** to open a **new passage tab**. On viewports **narrower than Tailwind’s `sm` breakpoint** (under 640px), when the profile **text size** is **Larger** or **Largest**, **Compare** and **Translation** dropdowns use **fixed pixel widths** (Compare wider than translation so the word **Compare** is not clipped) so the **Pin** control stays beside them on the first toolbar row (root `rem` scales with text size, so default `rem`-based widths were too wide).

## Optional `bible_verses` table (import scripts only)

The app **does not** read `bible_verses` for `/api/scripture` text. KJV, NASB, and LSB (and all other non-ESV codes) are fetched from **API.Bible** in [`gospel-admin/src/lib/bible-api.ts`](../gospel-admin/src/lib/bible-api.ts).

The repo still includes Supabase scripts that can bulk-load verses into `bible_verses` (e.g. `gospel-admin/scripts/import-kjv-bible.js`, `import-nasb-bible.js`, `import-lsb-bible.js`) for **data ownership, audits, or other tooling**—not as a runtime fallback when API.Bible fails. To remove the table from hosted Postgres after you no longer need that storage, run [supabase/archive/gospel-admin-sql/migrations/20260515_drop_bible_verses_table.sql](../supabase/archive/gospel-admin-sql/migrations/20260515_drop_bible_verses_table.sql) (see comments in the file; export data first if you care about it).

## Server scripture cache (ESV + API.Bible)

ESV and every API.Bible-backed translation store responses in the `scripture_cache` table (`text` plain passage; optional `woc_text` for red-letter markup — see [20260928_scripture_cache_woc_text.sql](../supabase/archive/gospel-admin-sql/migrations/20260928_scripture_cache_woc_text.sql)) to:
- Reduce API calls and costs
- Stay within provider limits (ESV free tier: max **500 verses** in cache at once, enforced via `enforce_esv_cache_limit`; each API.Bible translation code uses `enforce_translation_cache_limit` with the same **500-verse cap per translation**)
- Speed up repeated requests

**TTL**: `ESV_CACHE_TTL_DAYS` (default 30). API.Bible rows use `API_BIBLE_CACHE_TTL_DAYS` (default **14**, per provider refresh guidance).

**Setup (Supabase)**: Run [supabase/archive/gospel-admin-sql/enable_api_bible_translations.sql](../supabase/archive/gospel-admin-sql/enable_api_bible_translations.sql) to add `translation_settings` rows, widen `user_profiles.valid_translation`, and create `enforce_translation_cache_limit`. Enable each translation in Admin when ready.

**Admin UI**: On **Admin → Usage Reports** (`/admin/reports`), the **Server scripture cache** section shows per-translation reference counts and verse totals vs. the 500-verse limit for **ESV** and each enabled **API.Bible** translation, backed by `GET /api/admin/scripture-cache-stats`. The Translations dropdown links to that page for usage and cache details.

**Env (`gospel-admin/.env.local`)**:
- `API_BIBLE_KEY` — API.Bible token (sent as HTTP header `api-key`)
- `API_BIBLE_BIBLE_ID_KJV`, `API_BIBLE_BIBLE_ID_NASB`, `API_BIBLE_BIBLE_ID_LSB`, `API_BIBLE_BIBLE_ID_NIV`, `API_BIBLE_BIBLE_ID_NLT`, `API_BIBLE_BIBLE_ID_CSB` — each Bible’s **`id`** from the list below (not `dblId`)
- Optional: `API_BIBLE_BASE_URL` (default `https://rest.api.bible`)

**Finding Bible IDs** ([API.Bible Getting Started](https://api.bible/getting-started)): your key only returns Bibles you are licensed to use. List them with:

```bash
curl --request GET \
  --url https://rest.api.bible/v1/bibles \
  --header 'api-key: YOUR_API_BIBLE_KEY'
```

In the JSON response, each item in `data` includes `id` (use this in URLs as `bibles/{id}/passages/...`), plus `name` and `abbreviation` / `abbreviationLocal` so you can pick the right edition. If a translation does not appear, add it to your API.Bible account/plan first, then call the endpoint again.

Passage requests use USFM-style IDs (e.g. `JHN.3.16`); mapping lives in `gospel-admin/src/lib/api-bible-passage-id.ts`. Book abbreviations with a trailing period (`Phil. 4:8`, `Matt. 5:1`, `Gen. 1:1`) normalize to the same USFM ids as the period-less aliases. API.Bible passage text (including **LSB**) is normalized in [`api-bible-format.ts`](../gospel-admin/src/lib/api-bible-format.ts); publisher paragraph marks (¶) are omitted from displayed scripture and from cached rows on read.

## Scripture API

### Endpoint
```
GET /api/scripture?reference=John%203:16&translation=esv
```

### Bible full-text search

```
GET /api/scripture/search?q=grace&translation=esv&page=1&pageSize=20
```

Proxies **Crossway** `GET /v3/passage/search/` for **ESV** and **API.Bible** `GET /v1/bibles/{bibleId}/search` for **KJV, NASB, LSB, NIV, NLT, CSB** ([`bible-search-api.ts`](../gospel-admin/src/lib/bible-search-api.ts)). Query must be at least **three** characters; `translation` must be **admin-enabled**. Response: `{ translation, query, total, page, pageSize, totalPages, items: [{ reference, snippet }] }`.

In **ScriptureModal**, the header **Search Bible** control (`data-tour="scripture-modal-bible-search"`, left of **Listen**) opens **`BibleSearchModal`**: search runs in the **current reader translation** only; results are **paginated**; choosing a hit opens that reference as a **new passage tab** (`fromPassagePicker`). Closing the search modal **keeps the last results** so you can reopen Search and open another hit without retyping (session clears when the reader closes or the translation changes). This is separate from the tab-bar **in-passage search** spyglass (`ScriptureModalInPageSearch`), which finds text inside the open passage pane.

**Spoken audio (not cached):** `GET /api/scripture/audio?reference=…&translation=…` returns **302** to a provider audio URL. **ESV** uses Crossway’s passage-audio API (MP3 for the requested passage). For **one-chapter books** (Obadiah, Philemon, 2–3 John, Jude), M'Cheyne-style refs like `Obadiah 1` mean the whole book; the server expands them to `1:1–N` before calling ESV so text/audio are not limited to verse 1 (`scriptureReferenceForPassageQuery` in `parse-scripture-reference.ts`). **KJV, NASB, LSB, NIV, NLT, CSB** use API.Bible: `GET /v1/audio-bibles/.../chapters/...` (see [API.Bible — Audio Bibles](https://api.bible/api-reference)) — the **audio Bible** `bibleId` in that path is **not** the same string as the text `bibleId` in `API_BIBLE_BIBLE_ID_*`, but it must be **linked to that text bible**: `data.audioBibles` on `GET /v1/bibles/{textBibleId}`, or a row from `GET /v1/audio-bibles?bibleId={textBibleId}` with the same **DBL id** or edition abbreviation/name as the text bible. The server does **not** use unrelated linked audio (e.g. NASB audio while displaying LSB text). Optional override per translation: `API_BIBLE_AUDIO_BIBLE_ID_KJV`, `API_BIBLE_AUDIO_BIBLE_ID_NASB`, `API_BIBLE_AUDIO_BIBLE_ID_LSB`, etc. (from `GET /v1/audio-bibles`) when needed. Requires the same env as text (`ESV_API_TOKEN`, `API_BIBLE_KEY`, per-translation `API_BIBLE_BIBLE_ID_*`). If no audio is linked or the reference does not parse, the route may return 404/502. In **ScriptureModal**, **Listen** (**ESV only**) uses this route for the open passage—verse or chapter scope depending on verse/chapter view; the control is hidden for API.Bible text translations (`ScriptureModalChapterListen.tsx`).

### Scripture modal share deep links

**Share passage** appends a link to the **current** presentation profile, e.g. `https://{site}/default?scriptureRef=John%203%3A16&translation=esv` or `https://{site}/sg00042?scriptureRef=Romans%208%3A28`. Visiting that URL on the matching profile page opens **ScriptureModal** for the reference; optional **`scriptureView=chapter`** loads full-chapter context after open. Builder: [`gospel-admin/src/lib/scriptureModalShareUrl.ts`](gospel-admin/src/lib/scriptureModalShareUrl.ts); consumer: [`ProfileContent.tsx`](gospel-admin/src/app/[slug]/ProfileContent.tsx) (`scriptureRef` query param).

### Spurgeon study from the scripture modal (indexed sermons)

On **profile** pages, the scripture modal uses **`GET /api/scripture/spurgeon-links?reference=…`** while the modal is open (with **`onOpenSpurgeonStudy`** wired) to see if any indexed study resource cites that passage **or** if OpenBible cross references exist for the verse (`crossRefCount` on the same response). **Study** stays in the toolbar: it is **enabled** when that response includes at least one indexed match or `crossRefCount > 0`, and **disabled** (greyed out) while loading, on error, or when there are no matches. Clicking **Study** when enabled opens the study library modal on the **By scripture** tab with the current passage filled in (`libraryFocus="all"`). Results are sectioned **Cross references** first (Treasury of Scripture Knowledge via [OpenBible.info](https://www.openbible.info/labs/cross-references/), CC BY), then **Spurgeon** (`sg…`), **Edwards** (`je…`), **Morning & Evening** (`me…`), **Calvin** (`cv…`), **Matthew Henry** (`mh…`), and **Books** (any other public template with `spurgeon_passage_index` rows—e.g. `lgal`, `ltbw`, `ppgr`, `aogr`, `bxrp`, `jryh`, `jefow`, `jerea`, `jetog`, `lbst`, `twcm`–`twtc`, `mchy`) as indexed. Cross-reference rows use **`ScriptureHoverModal`** for a verse preview on hover (500ms delay, same as inline refs); clicking opens the related verse in **ScriptureModal** and **dismisses the Study modal** so the reader is visible (`onOpenScriptureReference` from [`ProfileContent.tsx`](gospel-admin/src/app/[slug]/ProfileContent.tsx)). The reader shows **verse text only** (no inline presentation subsection HTML). The reader opens on **verse** view (not full-chapter context).

`spurgeon-links` returns `{ "items": [{ "slug", "title", "kind" }], …, "crossRefCount" }` for templates with a row in `spurgeon_passage_index` for the same **canonical passage key** as scripture cache (`canonicalScriptureCacheReference` in [`gospel-admin/src/lib/api-bible-passage-id.ts`](gospel-admin/src/lib/api-bible-passage-id.ts)). Full cross-reference lists for the Study modal use **`GET /api/scripture/cross-references?reference=…&offset=&limit=`** (paginated; sorted Protestant canon order—book, chapter, verse; data under `gospel-admin/data/crossrefs/`, imported from OpenBible via `npm run import-cross-references`). Matthew Henry import also indexes **chapter-only** keys (`GEN.8`, `PSA.51`, …) from subsection titles (`Genesis — Chapter 8`, `Psalm 51`) so whole-chapter commentary matches verse-level lookups via same-chapter overlap. If there is **no exact** row, the API loads **same-chapter** index candidates (`passage_key` equals `BOOK.chapter` or `like BOOK.chapter.%`) and keeps rows where the modal passage and the index key **overlap in verse span** within that chapter—for example modal **`PHP.2.1-PHP.2.5`** with index **`PHP.2.3`**, or modal **`ACT.26.17`** with index **`ACT.26.15-ACT.26.18`**. Logic lives in [`gospel-admin/src/lib/spurgeon/spurgeonPassageKeyMatch.ts`](gospel-admin/src/lib/spurgeon/spurgeonPassageKeyMatch.ts). Cross-chapter USFM keys are not span-matched (exact key only). New CCEL imports also expand each indexed same-chapter range into per-verse keys (`passageKeysFromRefs` in [`gospel-admin/src/lib/spurgeon/ccelSermonHtml.ts`](gospel-admin/src/lib/spurgeon/ccelSermonHtml.ts)). Inline scripture detection normalizes **en dash** verse ranges to a hyphen so `data-gospel-ref` stays aligned ([`gospel-admin/src/lib/injectGospelInlineMarkersInHtml.ts`](gospel-admin/src/lib/injectGospelInlineMarkersInHtml.ts)). Combined preview items are capped at **8** for the toolbar hint, in order: Spurgeon sermons (A–Z, `Sermon N.` stripped) → Edwards sermons (A–Z) → Morning & Evening → Calvin (canon order) → Matthew Henry (canon order) → Books (A–Z by title). Response includes `sermonCount`, `edwardsCount`, `morneveCount`, `calvinCount`, `henryCount`, `bookCount`, and `crossRefCount`. Full book lists for a passage use **`GET /api/books/by-reference?reference=…`** (same index lookup, excludes library corpora). Related: `GET /api/spurgeon/sermons`, `GET /api/edwards/sermons`, and other library modal APIs.

**Provenance:** CCEL-imported corpora (Spurgeon sermons and *Morning and Evening*, Matthew Henry, Calvin commentaries, Edwards sermons, Luther on Galatians, Louis Berkhof’s *Systematic Theology*, Bunyan’s *Pilgrim’s Progress*) are attributed on the in-app **Copyright & Attribution** page (`/copyright`) as public-domain works with ThML source links to **Christian Classics Ethereal Library (CCEL)** and [CCEL copyright information](https://www.ccel.org/about/copyright.html). List: `gospel-admin/src/lib/ccelCopyrightAttributions.ts`.

### Word study (STEP Bible, Scripture modal)

On profile gospel pages, **ScriptureModal** includes a **Greek**, **Hebrew**, or **Aramaic** toolbar toggle (verse view only; `data-tour="scripture-modal-word-study"`) that opens a **word study overlay** floating over the reader’s verse scroll area (English text stays visible underneath; toolbar unchanged). It loads original-language data from [STEPBible-Data](https://github.com/STEPBible/STEPBible-Data) (CC BY 4.0)—**not** tied to the English translation (ESV, KJV, NASB, etc.). Tapping a word opens a **bottom sheet** over the word chips (`data-tour="scripture-modal-word-study-lexicon"`) with **Brief** / **Full** (Greek) / **Concordance** tabs, and a **Learn** tab on Greek, Hebrew, and Aramaic. **Brief** vs **Full** is remembered on this device until you switch. **Concordance** and **Learn** are not remembered. Opening another word returns to the stored **Brief** or **Full** choice, and Hebrew always opens **Brief**. If **Learn** is already open, tapping another Greek or Hebrew word keeps **Learn** open. The large Hebrew or Greek on each chip is the **form in the text**; the lexicon **lemma** is often the dictionary root without prefixes or suffixes. The **Concordance** tab lists every indexed verse for that Strong’s (reverse index from TAGNT/TAHOT), **one row per verse** even when the word appears multiple times in that verse; each row is a scripture link with hover preview (`ScriptureHoverModal`) and click navigates the reader to that verse. **Load more** paginates by raw occurrence count; the tab total still reflects all indexed hits. **Help → Tutorials → Greek and Hebrew word study** runs `runWordStudyFeatureTour` in `profileHelpTours.ts` (also included in **Full walkthrough** after **Scripture reader**).

| Endpoint | Purpose |
|----------|---------|
| `GET /api/scripture/word-study?reference=Romans%2012%3A2` | Hebrew (OT) or Greek (NT) tokens per verse: surface form, transliteration, Strong’s, brief gloss |
| `GET /api/scripture/lexicon?strongs=G3339&detail=brief\|full` | TBESG / TBESH brief entries; Greek **full** uses TFLSJ where available |
| `GET /api/scripture/concordance?strongs=G3339&offset=0&limit=50` | Paginated verse list for a Strong’s (`passageKey`, display `reference`, optional `gloss`) |

**Data on disk:** Imported JSON under `gospel-admin/data/stepbible/` (`words/{USFM}/{chapter}.json`, `lexicon/greek.json`, `lexicon/hebrew.json`, sharded `concordance/{greek\|hebrew}/{shard}.json`). No Supabase tables; `words/`, `lexicon/`, and `concordance/` are **gitignored**. Local: `npm run import-stepbible` from `gospel-admin/`. **Vercel:** `npm run build` runs `scripts/ensure-stepbible-data.js` to import when missing (~15–20 min on a cold build); cache `data/stepbible` in the Vercel project so redeploys skip re-download. Tests use `npm run import-stepbible:fixtures`.

**Scope:** Full Protestant canon (TAGNT + TAHOT). Verse ranges (same chapter, e.g. Romans 12:2–4) show word study for **each** verse in the range. Chapter context disables **Words**. In compare mode, **Words** still opens the same overlay above the reader (not tied to either translation column).

**Verse numbering:** STEPBible sometimes tags rows with an alternate English verse in brackets (e.g. `2Co.13.13[13.14]` → stored as **2 Corinthians 13:14**). The import script maps those to ESV/modern verse numbers. After an import fix, set Vercel env `FORCE_STEPBIBLE_REIMPORT=1` once (or clear the `data/stepbible` build cache) and redeploy so production JSON is regenerated.

**Surface cleanup:** Paragraph marks (¶) in STEPBible word surface forms are stripped when word study loads (`normalizeStepBibleWordFields` in [`step-bible-text.ts`](../gospel-admin/src/lib/step-bible-text.ts)) and on import (`import-stepbible-data.js`), so Greek/Hebrew chips show only the word form (e.g. `γῆν.`, not `γῆν.¶`).

**Learn (Greek):** `GreekLearnTab` teaches the inflected verse form. It shows that form, the stressed Erasmian respelling, IPA, and one tile per letter, diphthong, or breathing mark. Each tile is a button. A tap speaks that tile’s sound only, such as "ah" or "eye". A silent word-initial gamma before nu keeps its tile and the hint "silent here, at the start before ν", and the tap says "silent". Smooth breathing also says "silent". Letter clips are `.../greek-learn-audio/grc/letters/v2/<id>.mp3`. If that clip is missing, device speech reads the same sound. A letter tap stops word **Play**, and **Play** stops letter audio. **Play** runs only from a tap. The clip is `NEXT_PUBLIC_SUPABASE_URL/storage/v1/object/public/greek-learn-audio/grc/v1/<clip key>.mp3` (`greekLearnAudioClipUrl`). Clips are produced offline by `npm run generate-greek-learn-clips` (`gospel-admin/scripts/greek-learn/`). The bucket migration is `supabase/migrations/20261212220000_greek_learn_audio_bucket.sql` and is not applied by the app. Device speech (`speechSynthesis`, en-US, rate 0.8) reads `respellingPlain` only when that storage URL returns HTTP 400 or 404. A one-syllable `respellingPlain` drops a doubled consonant, except a leading `rr`, and spells `eh` before a consonant as `e`. The screen still shows TOYS, ahll, ehf, and FOHS while the voice receives toys, ahl, ef, and fohs. οι is `oi` when another syllable follows and `oy` in the last syllable. Letter hints stay the seminary values. An interrupted `play()` does not switch to device speech. The screen label is **Pronunciation: Erasmian (seminary)**. The rules follow Bill Mounce, *Basics of Biblical Greek*, chapters 3 and 4 (`tables.ts`). The screen does not name that book.

**Learn (Hebrew and Aramaic):** `HebrewLearnTab` teaches the verse form. It shows the cleaned pointed word (STEP `/` splits, `\` markers, maqqef, sof pasuq, paseq, and cantillation removed), **Reads right to left ←**, **Language: Hebrew** or **Language: Aramaic**, the stressed seminary / Modern Israeli respelling, IPA, and one tile per consonant with its vowel point. The letter is a button. A tap speaks that letter’s sound only. Tsade and final tsade say ts, as in cats. Aleph, ayin, and silent vowel letters say "silent". When a vowel point is present, a second button under the letter speaks that vowel sound, such as "ah". Silent sheva says "silent". Undotted bet, kaf, pe, and the matching final forms stay labeled undotted on the tile. Letter and vowel clips are `.../hebrew-learn-audio/heb/letters/v2/<id>.mp3`. If a clip is missing, device speech reads the same sound. A letter or vowel tap stops word **Play**, and **Play** stops letter audio. Prefix and suffix rows appear when STEP marks a `/` split. Morphology starting with `A` labels the word Aramaic; otherwise a Hebrew morphology tag keeps the word Hebrew, so Daniel 2:4 can mix both. If morphology is missing, `wordStudyLanguageLabelFromPassageKey` supplies the label. The divine name יהוה is read as Yahweh, with a short note, matching the LSB. Jerusalem written without yod is read as Yerushalayim. הוא pointed or transliterated as hi is read as hi. An unread ketiv chip has no Strong’s number; Learn still opens and says the written word is not read. Qere chips whose transliteration still shows the ketiv keep the qere Hebrew reading, which is the reading the LSB follows. **Play** runs only from a tap. The catalog is `NEXT_PUBLIC_SUPABASE_URL/storage/v1/object/public/hebrew-learn-audio/heb/v1/index.json`. When that catalog lists the word’s `hebrewClipKey`, Play loads `.../heb/v1/<clip key>.mp3` (`hebrewLearnAudioClipUrl`). Clips are produced offline by `npm run generate-hebrew-learn-clips` (`gospel-admin/scripts/hebrew-learn/`). The default run records the tight hard set: qamets hatuf, furtive patach, the divine name, Jerusalem written without yod, and Aramaic. `--fill-to N` then adds the most common remaining imported STEP forms until the catalog has N keys, and it skips keys already listed in `heb/v1/index.json`. The bucket migration is `supabase/migrations/20261220210000_hebrew_learn_audio_bucket.sql` and is not applied by the app. Device speech (`speechSynthesis`, en-US, rate 0.8) reads `respellingPlain` when the catalog does not list that key, or when a listed clip returns HTTP 400 or 404. Words that were never recorded do not request an MP3. The screen label is **Pronunciation: Seminary / Modern**. The screen does not name textbooks.

**Attribution:** Credit [STEP Bible](https://www.stepbible.org/) (Tyndale House, Cambridge), CC BY 4.0—see `/copyright`.

**Android (Capacitor):** The word-study card uses the same bottom inset floors as help-tour popovers (`72px` narrow web Android, `96px` native Capacitor Android via `body.capacitor-android` in `globals.css`) so it stays above the system navigation bar when `env(safe-area-inset-bottom)` is zero.

### Response
```json
{
  "reference": "John 3:16",
  "text": "[16] For God so loved the world...",
  "translation": "esv",
  "cached": false
}
```

### How It Works
1. For any supported translation, **`GET /api/scripture`** checks `scripture_cache` for a row matching the **canonical cache key** and translation, with `cached_at` newer than that translation’s TTL.
2. **Cache hit** → return stored text (HTTP `Cache-Control: no-store`; only `scripture_cache` dedupes). Keys use `referenceToApiBiblePassageId` when the reference parses (e.g. `Psalms 23:4a` and `Psalm 23:4` → `PSA.23.4`); otherwise a normalized string fallback.
3. **Cache miss** → call **ESV API** or **API.Bible** (`fetchScripture` in `bible-api.ts`) → upsert `scripture_cache` → run **`enforce_esv_cache_limit`** or **`enforce_translation_cache_limit`**.

**Headings vs. verse text**: ESV requests use `include-headings=false`. API.Bible passage requests use **`content-type=json`** with **`include-titles=false`** so section titles are not requested; `formatApiBiblePassageContent` maps each JSON `para` node to a paragraph (`\n\n` between blocks) and `[n]` verse markers for display. Search snippets and legacy cached plain text still use the string normalizer in `formatApiBiblePassageText`. `formatScripturePassageHtml` and `formatScriptureChapterHtml` inject Psalm 119 acrostic titles at display time, and `include-headings` and `include-titles` stay false.

**Selah**: `formatScripturePassageHtml` / `formatScriptureChapterHtml` wrap **Selah**, NLT **Interlude**, and **Higgaion. Selah** as a right-aligned italic mark with a line break before the next verse (`wrapScriptureSelahHtml` in [`scripturePassageHtml.ts`](../gospel-admin/src/lib/scripturePassageHtml.ts)).

### Verse Range Handling
Scripture references can include verse ranges using hyphens or en-dashes:
- `John 3:16-18` → Returns verses 16, 17, 18
- `Isaiah 40:25–26` → Returns verses 25 and 26 (en-dash character)

The parser handles both ASCII hyphens (-) and Unicode en-dashes (–) for proper formatting.

## Adding Translations

**API.Bible (KJV, NASB, LSB, NIV, NLT, CSB)** — Add env vars and Bible IDs, run the SQL migration, enable rows in `translation_settings`. Implementation: `fetchFromApiBible` in `gospel-admin/src/lib/bible-api.ts`.

**Bulk verse storage (`bible_verses`)** — Optional; use the import scripts if you want a local copy in Supabase. The running app does not fall back to this table when API.Bible errors.

## Performance

- **Cached ESV / API.Bible**: typically &lt;10ms per lookup
- **Fresh ESV or API.Bible call**: ~500–2000ms

## Attribution & Licensing

**KJV** - Public domain
- Source: scrollmapper/bible_databases (MIT licensed)
- 31,102 verses

**NASB** - Licensed content
- Copyright © 1960-1995 The Lockman Foundation
- Licensed through Digital Bible Library (DBL)
- 31,103 verses
- Attribution: www.lockman.org

**ESV** - Licensed content
- Copyright © 2001 by Crossway
- Free API tier available (max 500 verses cached, enforced via real-time LRU eviction)
- Attribution: www.esv.org

**LSB** - Licensed content
- Legacy Standard Bible Copyright ©2021 by The Lockman Foundation
- Managed in partnership with Three Sixteen Publishing Inc.
- Attribution: www.LSBible.org

**NIV / NLT / CSB** (via API.Bible)
- Text served under API.Bible and publisher terms; follow [API.Bible](https://rest.api.bible) and publisher attribution. Full publisher blurbs appear in the scripture modal footer, the gospel presentation footer, and the in-app Copyright & Attribution page (`/copyright`). **Which** translations get a blurb there follows **admin translation settings** (`translation_settings` / `GET /api/translations/enabled`): only enabled codes are shown; while the enabled list is loading, all known blurbs render to avoid a flash of missing legal text. Shared UI: `ScriptureFooterAttributionParagraphs`, `CopyrightScriptureAttributionSections`, helper `gospel-admin/src/lib/scripture-attribution-visibility.ts`.

## Related Documentation
- Full KJV details: [KJV_DATABASE.md](KJV_DATABASE.md)
- Translation setup: [BIBLE_TRANSLATION_FEATURE.md](BIBLE_TRANSLATION_FEATURE.md)
- API removal notes: [API_BIBLE_REMOVAL_COMPLETE.md](API_BIBLE_REMOVAL_COMPLETE.md)
