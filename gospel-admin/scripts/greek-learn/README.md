# Greek Learn clip generator

Offline tool. The site does not call a speech API when someone taps Play. It requests a file that this script has already uploaded.

## Dry run

From `gospel-admin/`, with New Testament STEPBible word files present (`npm run import-stepbible`):

```bash
npm run generate-greek-learn-clips -- --dry-run
```

That prints the form count, the respelling character count, and a floor and ceiling in dollars. It does not read API keys and it does not send audio requests. The price is `characters × takes × $15 / 1,000,000`. The floor is one take of every queued form. The ceiling is `--takes` (default 3) of every queued form. Early stop, which is the default, lands somewhere between those two and cannot be known until the clips are scored.

The run stops before a take that would make the bill pass $20. Fifteen microdollars does not divide $20 evenly, so the last allowed total is $19.999995.

## Real run

Do this only after the bucket migration has been applied and someone has approved the spend.

```bash
npm run generate-greek-learn-clips
```

Needs `XAI_API_KEY`, `SUPABASE_SERVICE_KEY`, and `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL` in the environment. The script refuses to start when `VERCEL` or `CI` is set. It also needs `ffmpeg` and the packages in `requirements.txt` (`python3 score_takes.py --check`).

Voice defaults to `helix` (`--voice`). `--no-early-stop` records every take and keeps the closest one. `--takes` cannot exceed 3. A passing take is trimmed, loudness-normalized, encoded as mono 24 kHz 48 kbps MP3, and uploaded to `grc/v1/<clip key>.mp3` with a one-year cache header. A failing form is listed in `review/flagged.csv` and is not uploaded.

The state file records every scored take. A later run does not synthesize a take that is already recorded, and it does not upload a key that is already in the bucket. `--prune` deletes local take files that are already in the state file. It does not delete bucket objects and it does not call the speech API. `--prune --dry-run` only prints the estimate.

`--review-pack N` writes the N most frequent passes, N random other passes, every flagged form, and every bench word that was in the run.

## Pass gate

A take passes when the phoneme edit distance is at most 0.2, the heard syllable count is inside the expected count after allowed hiatus merges, and a heard stress does not contradict the expected stress. A missing stress does not fail the take. `passGate.ts` is the decision the uploader uses. `score_takes.py --gate` is the same check for the audio script.

A οι class matches a heard `o`, and a heard `o` followed by `i` or `j`. `oɪ` is normalized to `oi` before that comparison. The distance limit is unchanged.

## Rescore stored takes

From `gospel-admin/`:

```bash
npm run generate-greek-learn-clips -- --rescore-state
```

That reads `scripts/greek-learn/state/takes.jsonl` and the mp3 files in `scripts/greek-learn/work/`. It prints how many rows would change pass or distance. It does not write the log, call speech, or upload.

```bash
npm run generate-greek-learn-clips -- --rescore-state --write
```

That writes the new pass and distance into `takes.jsonl`. It does not upload and it does not replace clips already in the bucket.

## Spoken spelling

The screen shows the seminary respelling. Helix receives `respellingPlain`. A one-syllable word collapses a doubled consonant, except a leading `rr`, and spells `eh` before a consonant as `e`. τοῖς is `toys`, ἀλλ᾽ is `ahl`, ἐφ᾽ is `ef`, and φῶς is `fohs`. οι is `oi` when another syllable follows, so οἶκον is `oi-kon`, and `oy` in the last syllable. Initial πν stays `pnyoo`. Letter hints do not change.
