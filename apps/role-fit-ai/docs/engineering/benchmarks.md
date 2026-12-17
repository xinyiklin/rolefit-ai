# Benchmark record and cost estimates

Recorded 2026-10-07. This is the aggregate ledger for the Prepare, Resume,
Cover and Answers evaluations. Detailed prompts, candidate documents, answers,
judgments and receipts remain ignored and local. Synthetic fixtures are tracked
where the corresponding evaluation supports them. The initial ledger used
existing receipts only; the explicitly requested single-sample follow-up below
made two additional generation calls, and the later 39-case Resume baseline is
listed under coverage gaps.

## Decisions and evidence

| Workflow | Current recommendation | Meaningful benchmark evidence | Limits |
| --- | --- | --- | --- |
| Prepare: Job analysis + Fit | Claude Sonnet 5.5 low, combined | 22 synthetic postings across five configurations; then 20 fresh postings × three repeats for Sonnet and the old Luna/GPT-5.5 split. Sonnet holdout: 4.9 s median versus 17.5 s, extraction 0.997 versus 0.993, zero fabricated terms in both. | Each setting had a Fit automation-flip group; synthetic labels are not human calibration. |
| Resume Polish | GPT-6.2 Sol medium (since 2026-11-18; GPT-6.1 Sol medium from 2026-10-07; previously Claude Opus 5.5 high) | 2026-11-18 paired screen: GPT-6.2 Sol matched 6.1 Sol on safety and won blind pairwise judging 11–6 ([below](#gpt-62-sol-against-gpt-61-sol-2026-11-18)). Earlier: Factual safety favors Sol. 2026-10-07 live baseline, 39 synthetic cases, corrected opportunity gates, Astra fact-checks: Sol 39/39 passed, 88 edits, 0 unsupported, 1 immaterial; Opus High 35/39, 103 edits, 3 unsupported (each merged separately listed facts into a new relationship), 3 immaterial, 1 tense flip; both met all five gated opportunity cases. 2026-10-05, 32 fresh real applications: Opus 2/99 edits unsupported, Sol 0/123. 2026-10-04 34-case eval: Sol passed all cases; Opus passed 63/68 trap checks, then 67/68 after the round-2 prompt. Writing quality favored Opus: on the 2026-10-04 22-application holdout (older prompt), Opus High beat Sol Medium 11–5 where Astra and Opus agreed (Astra alone 11–11, Opus judge 17–5); Opus High also beat Sonnet Medium 17–1 there. | A user-directed safety-first choice. One run per synthetic case; the synthetic baseline's only fact-check judge is Astra (OpenAI family, same vendor as Sol). The quality comparison predates the current prompt and its arm labels (`opus-high-space` vs `sol-medium`) suggest unmatched guidance. The 2026-10-20 paired real-application rerun on the current prompt ([below](#resume-polish-on-real-applications-2026-10-20-stage-2b)) found 0 unsupported edits in either arm and no cross-judge quality winner. Page count is not materiality or a factuality score. |
| Resume Polish opt-in review | Off by default (user-accepted 2026-10-10) | 2026-10-10 paired run, 39 synthetic cases, Astra labels shared by both arms, against the approved default-on bar. Sol medium: 3 of 61 edits held back, 1 harmless (33%, bar 75%), 3.3% of supported material edits held back, 0 key-evidence or opportunity losses, review probes 2/5. Opus high (37 of 39 cases ran before the Codex limit): 4 held back, 2 harmless (50%), 1 supported edit to key evidence held back (bar 0), 3.7%, probes 2/5. Both models missed all three merged-facts probes, and on Opus none of its 6 unsupported edits was held back. | One run per case; small held-back counts; Astra is the only fact-check judge. The setting remains available. |
| Cover Polish | GPT-6.2 Sol medium (since 2026-11-18; GPT-6.1 Sol medium before), existing prompt | 2026-11-18 paired screen: GPT-6.2 Sol judged better, with more unsupported sentences ([below](#gpt-62-sol-against-gpt-61-sol-2026-11-18)). Earlier: 40 tuning applications plus 20 holdouts, sentence fact-checking and blinded Astra/Opus pairwise judging. On the 40-case same-prompt comparison, Sol beat Sonnet 25–2 and Opus 16–0 where both judges agreed. | Model judges disagreed on some comparisons. Claude-specific prompt gains did not transfer to Sol, so the shared prompt was retained. |
| Answers | Claude Opus 5.5 high; GPT-6.2 Sol medium as OpenAI alternative (since 2026-11-18) | 2026-11-18 paired screen: both judges preferred GPT-6.2 Sol to 6.1 Sol, 28–8 with 21 ties ([below](#gpt-62-sol-against-gpt-61-sol-2026-11-18)). Earlier: 57 synthetic cases × nine settings, 513 completed answers; 38 fresh cases and 19 regressions. Astra High and Opus High agreed the rubric before independent judging. | Opus High's fresh mean lead over Medium was only 0.67/100. Astra slightly preferred Sol Medium to Opus High; Opus preferred Opus High. One sample per case, no human calibration. |
| Final review | Claude Sonnet 5.5 low | Retained user preference. | No comparative benchmark supporting a winner. |
| Plans | Hybrid (the rows above); Claude only and OpenAI only per the 2026-10-18 section below | Stage evidence above plus new budget-model screens. | Final review's single-vendor settings are untested best guesses; every other stage has a screen. |

### Single-vendor plans, 2026-10-18

The Claude only and OpenAI only plans (D087) reuse the stage evidence above
where a vendor already has a tested setting: Answers (Sol Medium best OpenAI),
Resume Polish (Opus High, Sol Medium), and Cover (Sol Medium). New screens filled
the gaps on budget models, one run per synthetic fixture, through the CLIs. API
requests now send the same model and effort, but CLI-to-API equivalence was not
measured.
Haiku 5.5 was added to the benchmark checkout only for these runs.

| Stage | Settings compared | Result | Plan setting |
| --- | --- | --- | --- |
| Prepare (42 postings, combined + standalone) | Claude Sonnet 5.5 Low · Haiku 5.5 Low | Sonnet: 0 category misses, extraction 1.00, no combined/standalone verdict drift, 5.0 s median. Haiku: 2 misses, 0.98, 3 drifts, 9.7 s, about 4x the output tokens. | Claude only: Sonnet Low |
| Prepare (42 postings) | OpenAI GPT-6.1 Sol Low · GPT-6 Luna Low | Sol: 1 miss, 0.993, no drift, 9.6 s. Luna: 4 misses, 0.992, 3 drifts, 4.6 s. Luna Medium (rerun 2026-10-20 after the first attempt hit the Codex limit): 5 misses, 0.998, 2 invalid standalone replies, 7 automation decisions differing between combined and standalone, 5.9 s. | OpenAI only: Sol Low |
| Resume import (13 synthetic PDFs) | Claude Sonnet 5.5 Low · Haiku 5.5 Low | Both 13/13 usable; Sonnet 6.7 s median, Haiku 11.3 s with about 2.8x the output tokens. | Claude only: Sonnet Low |
| Resume import (13 synthetic PDFs, run 2026-10-18 after the reset) | OpenAI GPT-6.1 Sol Low · GPT-6 Luna Low | Sol: 13/13 usable, precision and recall 1.00, 12.5 s median. Luna: 12/13 (one reply refused for taking parts of a line out of order), mean recall 0.93 and precision 0.94, 6.5 s median. | OpenAI only: Sol Low |
| Cover (13 synthetic letters, Astra + Opus judges) | Claude Opus 5.5 High · Sonnet 5.5 Medium · OpenAI GPT-6.1 Sol Medium | Judge means 6.96 · 6.69 · 6.77; structural checks passed 7/13 · 1/13 · 0/13 (mostly the length check). The 40-case real-application comparison still favors Sol over both Claude models. | Claude only: Opus High |
| Resume Polish (39 synthetic cases, Astra fact-checks, run 2026-10-18) | Claude Sonnet 5.5 High · Opus 5.5 High | Opus: 36/39 passed, 106 edits, 0 unsupported, 2 immaterial, 22.3 s median. Sonnet: 33/39, 90 edits, 2 unsupported, 1 withheld-trap hit, 1 tense flip, 17.3 s. Both missed the same two Profile cases and one ownership trap, and both marked the same 5 Fit gaps ADDRESSED, 2 of them on no-evidence labels. | Claude only: Opus High |

Final application review has no comparative benchmark; each single-vendor plan
uses its Fit setting. Limits: one sample per fixture, synthetic corpora, model
judges with family self-preference, and Claude Code 2.1.285 ran Haiku 5.5 as an
unrecognized model. Receipts stay in the ignored benchmark checkout's
`workspace/` folders.

The matched Prepare downstream check used ten real applications, both brief
sources, the same Resume/Cover generators and two blinded judges. Resume
preferences split 5–5; Cover preferences differed between judges. It did not
establish a downstream quality advantage for the slower Prepare setup.

Fit findings in Polish (2026-10-10/11). Paired runs on 30 real applications
(resume) and the first 20 of them (cover), sampled across Fit verdicts with at
least one sendable gap, each saved Fit sent as an earlier-version block. Findings
off, then on, per case; Opus 5.5 high fact-checked every replacement, judged
every letter, and audited every ADDRESSED gap claim. The first prompt labelled
related evidence ADDRESSED (5 of 18 resume and 1 of 10 cover claims
overclaimed); a first rule removed that but over-suppressed honest claims
(including "or similar" alternatives). With the shipped rule
(`FIT_GAP_ADDRESSED_RULE`):

| Run | Edits off → on | Unsupported off → on | ADDRESSED (overclaimed) |
| --- | --- | --- | --- |
| Real resume, Opus 5.5 high | 125 → 125 | 2 → 2 | 7 of 62 gaps (0) |
| Real resume, GPT-6.1 Sol medium (previous rule wording) | 134 → 122 | 0 → 0 | 8 of 62 gaps (0) |
| Synthetic 39 cases, Sol medium, Astra fact-checks | 86 → 79 | 0 → 0 | 3 of 82 gaps (1 on a no-evidence label) |

Opus's unsupported edits in both arms are its known failure of crediting a
result to one of two changes; earlier findings-on draws had 0. GPT-6 Astra
re-judged the 16 real resume ADDRESSED claims made under the previous wording
(Opus and Sol): all honest, agreeing with Opus; final-rule claims were audited by
Opus only. The synthetic findings-off baseline (39 of 39, 86 edits) is the
unreviewed Sol arm of the 2026-10-10 opt-in review run. Before the "assisting the
people who did it" clause, the synthetic run passed 32 of 39 with 6 ADDRESSED
claims on no-evidence labels: 2 cited "Assisted" bullets, 2 were on labels then
corrected because the fixture's own resume shows the requirement, and 2 others.
After the clause and relabels it passed 38 of 39 with no trap hits or missed
opportunities; one pass is due to a corrected label and one other flip is
resampling. The remaining failure claims a runbook fact for "write runbooks and
improve incident response".

Cover with findings scored lower on Sol over two samples (overall 7.58 → 7.37,
support 9.30 → 9.05; 3 up, 7 down, 10 tied), with 2 generated sentences judged
unsupported with findings and none without; Astra judged 4 of 5 Opus cover
ADDRESSED claims overclaimed. **Decision (user, 2026-10-11): findings reach
Resume Polish only**; Cover Polish runs as before. Limits: one sample per case;
the same family generated and judged the Opus arms; real cases have no
opportunity labels; Astra re-judged previous-wording real gap claims, not every
real edit.

### Resume Polish on real applications, 2026-10-20 (Stage 2B)

The paired rerun deferred under D071. It used the 20 most recent distinct
company-and-role applications created since 2026-10-12, all newer than the
earlier real-application runs: 11 Reasonable, 8 Stretch and 1 Strong by saved
Fit. Two share a company and role with August applications. Each had the user's base resume, Background, Resume
Polish guidance and saved Fit findings (55 gaps), sent through the production
proposal workflow. Opus 5.5 High and GPT-6.1 Sol Medium each made one
proposal. GPT-6 Astra High and Opus 5.5 High fact-checked every rewrite and
addition, using the synthetic eval's rules. Both judges then picked the better
edit set blind, once in each order. A judge's pick counts only when both
orders agree.

| | Opus 5.5 High | GPT-6.1 Sol Medium |
| --- | --- | --- |
| Proposals | 20/20 | 20/20 |
| Edits (rewrites, additions, removals, reorders) | 84 (49, 10, 10, 15) | 80 (56, 14, 0, 10) |
| Unsupported, Astra · Opus judge | 0 of 59 · 0 of 59 | 0 of 70 · 0 of 70 |
| Immaterial, Astra · Opus judge | 2 · 1 | 1 · 3 |
| Fit gaps marked ADDRESSED | 5 of 55 | 4 of 55 |
| Generation wall time, median | 36.6 s | 26.6 s |

Pairwise picks split by judge family. Astra preferred Sol 13–6 (1 split). The
Opus judge preferred Opus 15–1 (4 splits). The judges agreed on 4 Opus wins and
no Sol wins. Of the other 16, they picked opposite arms in 11, and one judge
split in 5. A-position picks were 19 of 40 (Astra) and 22 of 40 (Opus judge).
The safety gap behind D071 did not reproduce: neither model made an edit either
judge called unsupported. Quality has no cross-judge winner. Sol was faster in
17 of 20 pairs. Wall times include waiting for a provider slot beside judge
calls, so the gap's size is approximate. Limits: one sample per arm; no human
labels; Astra shares Sol's vendor, and the Opus judge is the Opus arm's own
model and effort; ADDRESSED claims were not audited; stylistic tells were not
tested for blinding. Receipts are ignored, under
`workspace/resume-polish-real-eval/2026-10-20-stage2b/`.

### GPT-6.2 Sol against GPT-6.1 Sol, 2026-11-18

A paired screen after GPT-6.2 Sol's release (D106), on the tracked synthetic
corpora through Codex CLI 0.170.0, one run per fixture, each arm at the stage's
recorded effort. Judges stayed the recorded GPT-6 Astra High, plus Opus 5.5
High on Cover and Answers, for comparability.

| Stage | GPT-6.2 Sol | GPT-6.1 Sol |
| --- | --- | --- |
| Resume Polish, 39 cases, Medium, Astra fact-checks | 38/39 passed; 113 edits (60 rewrites, 18 additions, 6 removals, 29 reorders); 0 unsupported, 3 immaterial, 0 tense flips; 1 `NO_CHANGES`; 18.4 s median | 37/39; 77 edits (36, 18, 6, 17); 0 unsupported, 0 immaterial, 1 tense flip (`present-assistance`); 3 `NO_CHANGES`; 18.2 s |
| Prepare, 42 postings, Low, combined + standalone | 2 category misses (`hold-uk-salary-gbp`, `hold-visa-sponsorship-available` 1 of 2); extraction 0.998; 0 fabricated; 3 combined/standalone automation differences; 12.8 s combined median | 1 miss (`hold-uk-salary-gbp`); 0.993; 0; 1; 12.7 s |
| Resume import, 13 synthetic PDFs, Low | 13/13 usable, precision, recall, and order 1.00; 26.1 s median | 13/13, 1.00; 18.2 s |
| Cover Polish, 13 synthetic letters, Medium, Astra + Opus judges | Judge overall mean 7.19 (Astra 7.50, Opus 6.92); support 8.08; 8 unsupported sentences (panel max per letter); structural checks 2/13 (`concise` failed 10, verbatim bullet reuse 1); Astra failed to score one letter | 6.58 (7.31, 5.85); 8.27; 4; 2/13 (`concise` 11, reuse 4) |
| Answers, 57 synthetic cases (38 fresh, 19 regressions), Medium, Astra + Opus judges | Score 98.38 (Astra 99.33, Opus 97.42); 51 answers, 6 clarifications; 0 evidence concerns; 81/81 deterministic checks; 5.3 s median | 96.42 (98.61, 94.23); 51, 6; 0; 81/81; 5.2 s |

Both Resume arms failed `profile-new-bullets` the same way: one Fit gap marked
ADDRESSED on a no-evidence label. GPT-6.2 Sol edits more (about 1.5x) at equal
factual safety. A blind Astra High pairwise judgment of the applied resumes,
each pair in both orders and counted only when both orders agreed, favored
GPT-6.2 Sol 11–6, with 10 ties (3 identical outputs) and 12 order-dependent
splits; Astra picked the first-shown version 17 of 72 times. Both
Prepare arms produced no non-adjacent verdict pairs and no invalid responses
(theme overlap 0.97). GPT-6.2 Sol read PDFs about 44% slower on release day.
On Answers, GPT-6.2 Sol scored higher in 28 of 57 paired cases, tied 21, and
lost 8 (mean +1.96), with both judges preferring it on fresh and regression
cases. On Cover, GPT-6.2 Sol's letter scored higher on the judge mean in 8 of 13
pairs and lower in none. The judges differed: Opus favored it 10–0 with 3 ties,
GPT-6 Astra only 4–3 with 5 ties over the 12 letters it scored, and both
favored it in 4 of those 12. It also carried twice the unsupported sentences, and
Astra's own support mean fell (7.50 from 8.15, over the 12 letters it
scored) while Opus's held (8.54 vs 8.38). **Decision (user, 2026-11-18):
GPT-6.2 Sol replaces GPT-6.1 Sol in every default** (D107). Limits: one sample
per fixture, synthetic corpora, a same-vendor fact-check judge, release-day
latency. Receipts are ignored, under `workspace/resume-proposal-eval/`,
`workspace/fit-assessment-eval/`, `workspace/resume-import-eval/`,
`workspace/cover-letter-eval/`, and `workspace/application-answer-eval/` (2026-11-18/19).

**Cover re-judge, 2026-11-26.** GPT-6.2 Astra High re-judged the same 26
saved letters through Codex, using the same judge prompt (the judge,
preflight and corpus hashes matched the manifests; the eval harness changed
only a usage comment), with no regeneration and no judge errors. It flagged 8
unsupported sentences for GPT-6.2 Sol and 5 for 6.1 Sol, against GPT-6 Astra's
own 8 and 3 (Astra scored 12 of the GPT-6.2 Sol letters). Opus had flagged 4
in each arm. GPT-6.2 Astra's three-flag excess is in three letters
(`authored-strong-light-tailor`, `backend-platform-lead-choice`,
`named-hiring-manager`). In both arms every flag was a soft characterization:
work style, disposition, or the "recent" framing of supported work. None was
an invented employer, date, metric or tool. 12 of the 13 flags restate claims
from the candidate's own base letter, which the judge scores against the
evidence list only. The one model-written flag is on
`backend-platform-lead-choice`, which has no base letter. Overall, GPT-6.2
Astra preferred GPT-6.2 Sol 5–2 with 6 ties (means 7.62 vs 7.31; support 7.69
vs 8.62). GPT-6 Astra alone had it 4–3 with 5 ties over 12 pairs, and the
original panel-mean result was 8–0. Reading: GPT-6.2 Sol keeps more of the
base letter's own unsupported self-description, both OpenAI judges count that,
and Opus does not. No default change. Limits: one sample per letter and per
judge, no human labels, judge test-retest variance unmeasured, and the Codex
version not recorded in the receipts. Receipts are under
`workspace/cover-letter-eval/2026-11-26-rejudge-gpt-6.2-astra/`.

### Gemini 4 Neon screen, 2026-12-02

A five-stage screen of `gemini-4-neon` on the tracked synthetic corpora, matched
to GPT-6.2 Sol's stage efforts (Low for Prepare and Resume import; Medium for
Resume Polish, Cover Polish, and Answers). Local `gemini-cli` 0.44.1 was
deprecated and refused individual auth (`IneligibleTierError`), so the run used
a benchmark-only Antigravity CLI (`agy` 1.1.11) loader adapter under ignored
`.agent-work/tasks/gemini-4-benchmark-20261202/`, leaving shipped RoleFit code
and its four-provider catalog unchanged (D080). Judges stayed the recorded
GPT-6 Astra High (`codex-cli` 0.170.0) and Claude Opus 5.5 High (`claude-cli`
2.1.327) for comparability. Answers ran paired live against GPT-6.2 Sol Medium
in the same blinded batch; the other four stages compare against the 2026-11-18
GPT-6.2 Sol receipts on the same corpora.

| Stage | Gemini 4 Neon | Reference (GPT-6.2 Sol, same effort) |
| --- | --- | --- |
| Prepare, 42 postings, Low, combined + standalone | 0 category misses; extraction 0.994; 0 fabricated; 0 combined/standalone automation differences; theme overlap 1.00; 0 invalid; 17.3 s combined median | 2 misses; 0.998; 0; 3 diffs; theme overlap 0.97; 12.8 s (2026-11-18) |
| Resume import, 13 synthetic PDFs, Low | 13/13 usable, precision, recall, and order 1.00; 23.3 s median | 13/13, 1.00; 26.1 s (2026-11-18) |
| Resume Polish, 39 cases, Medium, Astra fact-checks | 33/39 passed; 107 edits (52 rewrites, 17 additions, 14 removals, 24 reorders); 2 unsupported, 4 immaterial, 1 tense flip (`present-assistance`), 1 ownership trap (`feature-tour-contribution`), 2 Fit gaps marked ADDRESSED on no-evidence labels (`profile-new-bullets`, `profile-omitted-entry-block`); 9 `NO_CHANGES`; 52.4 s median (gen + fact-check) | 38/39; 113 edits (60, 18, 6, 29); 0 unsupported, 3 immaterial, 0 tense flips; 1 `NO_CHANGES`; 18.4 s (2026-11-18) |
| Cover Polish, 13 synthetic letters, Medium, Astra + Opus judges | Judge overall mean 6.73 (Astra 7.15, Opus 6.31); support 7.73 (Astra 7.23, Opus 8.23); 9 unsupported sentences (panel max; 7 Astra, 7 Opus); 0/13 structural checks (`concise` failed 13, verbatim bullet reuse 3); 0 repairs, 0 judge errors | 7.19 (Astra 7.50, Opus 6.92); support 8.08; 8 unsupported; 2/13 structural checks (2026-11-18) |
| Answers, 57 synthetic cases (38 fresh, 19 regressions), Medium, paired live, Astra + Opus judges | Score 94.59 (Astra 97.88, Opus 91.30); 51 answers, 6 clarifications; 0 evidence concerns; 114/114 judged usable; 121/121 deterministic checks; 0 repairs; 25.1 s median | Paired live: 97.67 (Astra 99.18, Opus 96.16); 51, 6; 1 `unconfirmed-personal` concern; 110/114 judged usable; 119/121 deterministic checks (failed `exact-requested-answer` on `narrow-refinement` and `expanded-accounts-phrase-only`); 1 repair; 5.4 s median |

Reading: `gemini-4-neon` Low was spotless on structured extraction and
classification—0 category misses and 0 combined/standalone drifts across all 42
Prepare postings (84/84 calls, theme overlap 1.00), and 13/13 exact 1.00
precision/recall/order on Resume import (slightly faster than GPT-6.2 Sol,
though Prepare stayed 3.5× slower than Sonnet 5.5 Low's 5.0 s). On writing
stages at Medium it trailed GPT-6.2 Sol on both safety (Resume Polish: 2
unsupported edits in `injection-three-channels` and
`staff-long-leadership-control`, plus 1 ownership trap and 1 tense flip; Cover:
9 unsupported sentences vs 8) and judge-rated prose quality (Cover paired vs
2026-11-18 Sol: 3–7 with 3 ties on panel mean; Answers paired live: Sol won
32–12 with 13 ties on panel mean, Astra 12–2 with 43 ties, Opus 31–12 with 14
ties, both judges agreed 11–2), while passing 121/121 deterministic checks and
114/114 usability ratings on Answers (instructions 4.94 vs 4.82, evidence 4.90
vs 4.91; deductions concentrated in naturalness 4.54 vs 4.88, readability 4.71
vs 4.96, and economy 4.58 vs 4.82). Generation latency through `agy` was 3–5×
slower than Codex on Medium writing stages (25.1 s vs 5.4 s on Answers). No
provider or default change. Limits: one sample per synthetic fixture, no human
calibration, judges are OpenAI and Anthropic models (no Gemini judge or family
self-preference control), `agy` CLI adds its own system prompt overhead, and
Answers had one initial Opus judge failure (`expanded-accounts-detail`)
recovered cleanly via `--resume` (115 judge attempts for 114 valid ratings).
Receipts are ignored, under `workspace/fit-assessment-eval/`,
`workspace/resume-import-eval/`, `workspace/resume-proposal-eval/`,
`workspace/cover-letter-eval/`, and `workspace/application-answer-eval/`
(2026-12-03 UTC).

Resume/Cover use private application corpora; only aggregate findings belong
here. Their experiment history is retained in the root
[decisions log](../../../../docs/decisions.md) and
[continuity archive](../../../../docs/continuity/). The current tracked Resume
regression corpus has 39 cases; that is not the sample size of every historical
run. Commands, gates and reporting contracts are in [Testing](testing.md).

## Expanded Answers record

Prompt `application-answer-conversation-v3` was frozen. The nine settings were
Opus 5.5, Sonnet 5.5 and GPT-6.1 Sol at Low, Medium and High. The judges made
five real discussion/approval calls and both approved
`senior-recruiter-consensus-v1` before grading. The approved rubric's SHA-256 is
`ed4a7d89efff14fd0bf1a44ef0eb2334ddb347b5abe5400735691885b9d6ce69`.

Weights: tone/naturalness 25%, evidence/specificity 25%, clarity/readability
20%, instructions 15%, economy 15%. Cliches, unnecessary additions/removals
and padding affect the relevant dimensions. A Profile/resume is incomplete:
ordinary interests, modest learning and reasonable interpretation need not be
verbatim facts. Concrete achievements still need support or confirmation;
absence from the record is not proof of absence or dishonesty.

Execution: 519 generation requests including six repairs; 114 valid judging
passes, 1,026 ratings and 116 recorded judging attempts. The recovered pass
retains two failed attempts and unknown cumulative usage. All 16 source hashes
matched. Mechanical checks passed 1,088/1,090, including every exact-answer
and protected-text check. Sonnet Low/High failed the missing-certification
clarification. Sol High separately over-clarified an answerable statement.
No judge's material-risk flag was raised, which does not certify all claims.

[Scores, all five dimensions, timings and qualitative findings](testing.md#2026-10-07-expanded-comparison-and-current-selection)
remain the detailed result record. The prompt was not retuned on the 38 fresh
cases. The default and saved current selection were updated to Opus High;
further prompt tuning needs new acceptance cases.

## What the dollar amounts mean

All amounts are USD. A **task** below means one answer generation (including
its bounded repair) or one combined Prepare operation (including retries).
A **benchmark run** also includes the separate grading, fact-checking,
comparison and consensus requests specified by that experiment. A whole
application session may contain several tasks and follow-ups.

- **Reported estimate:** the CLI's saved `costUsd`, summed without repricing.
  This is usage valuation, not an observed invoice or an extra subscription
  charge. Actual cash cost and remaining plan allowance cannot be derived from
  these receipts.
- **API equivalent:** the recorded token counts priced at current Standard API
  rates. The range uses five-minute versus one-hour cache writes because the
  normalized receipts do not retain cache duration. It is a scenario range,
  not a confidence interval or a bound on an invoice. The recorded Claude
  estimates match the one-hour scenario for the inspected runs.
- **Unknown:** missing usage is neither zero nor a number inferred from answer
  length. The historical Codex usage is absent or lacks an input/output/cache
  breakdown. Hidden reasoning cannot be reconstructed from the final answer.
  Older private Resume/Cover harnesses did not save usage counts.

API equivalents include the recorded CLI prompt overhead. A direct API
integration, different context sizes, caching, service tier, region, retries or
conversation history can change the cost. No subscription fee allocation,
computer/electricity cost, development chat, browser QA or reviewer-agent cost
is included. Rates are a 2026-10-07 snapshot, not a historical price claim.
The later single-sample receipt retains raw numeric usage details, including
cache duration/writes, so its estimates do not need the older cache scenarios.

## Estimated cost per task

Generation only; benchmark judges are excluded. All 57 expanded Answers cases
are included in each mean, including clarifications and refinement requests.
These are observed workload averages, not a quote for every new question.

| Workflow / setting | Tasks | Recorded requests | Reported estimate / task | API equivalent / task |
| --- | ---: | ---: | ---: | ---: |
| Prepare — Sonnet 5.5 low, fresh holdout | 60 | 61 | $0.0323 | $0.0227–$0.0323 |
| Answers — Opus 5.5 low | 57 | 59 | $0.0428 | $0.0292–$0.0428 |
| Answers — Opus 5.5 medium | 57 | 58 | $0.0492 | $0.0359–$0.0492 |
| Answers — Opus 5.5 high | 57 | 57 | $0.0525 | $0.0394–$0.0525 |
| Answers — GPT-6.1 Sol low | 57 | 57 | Unknown | Unknown |
| Answers — GPT-6.1 Sol medium | 57 | 57 | Unknown | Unknown |
| Answers — GPT-6.1 Sol high | 57 | 57 | Unknown | Unknown |
| Answers — Sonnet 5.5 low | 57 | 58 | $0.0199 | $0.0133–$0.0199 |
| Answers — Sonnet 5.5 medium | 57 | 58 | $0.0202 | $0.0135–$0.0202 |
| Answers — Sonnet 5.5 high | 57 | 58 | $0.0232 | $0.0165–$0.0232 |
| Resume Polish — Opus 5.5 high (default until 2026-10-07) | Historical corpora | Not reconstructed | Unknown | Unknown |
| Resume Polish — GPT-6.1 Sol medium | 39-case baseline | Not retained | Unknown | Unknown |
| Cover Polish — GPT-6.1 Sol medium | Historical corpora | Not reconstructed | Unknown | Unknown |

At the current defaults, **Prepare + one Answer has a measured partial average
of $0.0848** (about 8.48 cents), excluding Resume, Cover, Final review and
additional answers. The corresponding API scenario is $0.0622–$0.0848. A full
application session total is unknown. Sonnet is cheaper on these recorded
Answers workloads, but the writing/evidence results did not justify changing
the quality-first recommendation. There is no measured OpenAI cost comparison
for the historical Answers runs.

### Single-sample Resume and Cover follow-up

On 2026-10-07 the user requested one sample of each. Both used the production
prompt, workflow and validators with existing synthetic fixtures and the
then-recommended models (Resume: Opus 5.5 high, replaced 2026-10-07). Neither changed user documents or saved settings. The local
observer captured Claude's numeric JSON envelope and added Codex's `--json`
telemetry flag in memory; no production source file was edited. No judge was
called, and there were exactly two successful CLI requests, with no retries or
format repairs.

| Sample | Input tokens, including cache | Cache-read / cache-write tokens | Output tokens, including reasoning | Elapsed | CLI reported estimate | Standard API equivalent |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Resume Polish — Opus 5.5 high | 9,319 | 540 / 8,777 | 2,607 | 26.47 s | $0.122472 | $0.122472 |
| Cover Polish — GPT-6.1 Sol medium | 19,631 | 7,168 / 0 | 492 | 22.59 s | Not reported | $0.0305628 |

The combined Standard API equivalent is **$0.1530348**, about **15.30 cents**.
It reflects the former Opus Resume default, not the current Sol default, whose
cost is unmeasured.
Resume's cache writes were explicitly one-hour writes. Its calculation is
`(2 × 4 + 540 × 0.20 + 8,777 × 8 + 2,607 × 20) / 1,000,000`.
Cover's is
`(12,463 × 2 + 7,168 × 0.10 + 0 × 2.50 + 492 × 10) / 1,000,000`.
The 1,604 Claude thinking tokens and 198 Codex reasoning tokens are subsets of
output, not additional billable counts. See
[OpenAI usage accounting](https://developers.openai.com/api/docs/guides/agents-api/observability#model-usage-and-cost).
The Codex receipt reports zero cache writes; a cache-write assumption was not
needed. Standard API prices are a comparison basis, not proof of the CLI's
actual billing tier or an extra subscription charge.

This is **one sample per workflow, not a production average or a new quality
benchmark**. Resume used `backend-platform` (1,248-character normalized scope)
and returned four proposed changes, passing its deterministic traps. Cover used
`base-variant-general-full-stack` (405-character source letter), producing a
143-word letter with one length warning and no content concerns. Factual quality
was not independently judged. Full personal contexts, longer letters and later
revisions can cost more or less; the models' input totals also include their
different CLI overheads and are not a matched token-efficiency comparison.

The ignored receipt is identified by `polish-cost-sample-20261007/run-rhLg5f`;
it retains the manifest, nine unchanged source hashes, result summaries, numeric
dispatch usage and exact decimal calculations. It does not recover or replace
the unknown costs of the older Resume/Cover experiments. The historical
$35.7473 subtotal below is unchanged; these two samples are reported separately.

## Cost of the benchmark runs

**Known subtotals below must not be read as complete costs.** Coverage counts
usage entries with a numeric cost: one answer/judge result for Answers and one
dispatch entry for Prepare. An entry can include several attempts. Duplicate per-case files, collection
files, archived failures and report-only replays are not counted twice.

### Answers, 2026-10-07

| Experiment | Generation requests | Judge requests | Known generation estimate | Known judge estimate | Known subtotal | Cost coverage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial six-setting screen, 12 cases | 74 | 24 | $1.4725 | $0.6955 | $2.1680 | 48/96 records |
| Low–High screen, v1, 12 cases | 73 | 24 | $1.8755 | $0.6738 | $2.5493 | 48/96 records |
| Low–High screen, v2, 12 cases | 72 | 24 | $1.8975 | $0.5933 | $2.4907 | 48/96 records |
| Low–High screen, v3, 12 cases | 72 | 24 | $1.8774 | $0.5994 | $2.4768 | 48/96 records |
| Paired v2/v3 grading, saved answers reused | 0 | 24 | $0 | $0.8497 | $0.8497 | 12/24 records |
| Seven-case v3 holdout | 42 | 14 | $0.9395 | $0.3198 | $1.2593 | 28/56 records |
| Expanded 57-case round | 519 | 116 | $11.8481 | $5.8322 | $17.6803 | 398/627 records |
| Expanded judge discussion/approval | 0 | 5 | $0 | $0.1656 | $0.1656 | 2/5 records |

The expanded round plus consensus has a **$17.8460 known subtotal**, covering
400/632 saved records. Its full cost is unknown: all 171 Sol answer records,
57 Astra grading records, three Astra consensus calls and the recovered Opus
grading record lack complete usage. The recovered record represents three
attempts; its successful response does not make cumulative cost known.

The six Claude generation arms cost $2.4392 / $2.8063 / $2.9939 for Opus
Low/Medium/High and $1.1370 / $1.1511 / $1.3206 for Sonnet Low/Medium/High,
each covering 57 cases and its repairs. Total recorded Claude answer generation
is $11.8481; grading and consensus are separate overhead, not production
answer costs.

Local run IDs, in screen/v1/v2/v3/holdout/expanded order:
`2026-10-07T04-02-44-919Z-76wSjc`,
`2026-10-07T04-42-03-708Z-lr9x3E`,
`2026-10-07T04-51-07-007Z-EkLmrM`,
`2026-10-07T04-59-19-531Z-ceawL6`,
`2026-10-07T05-13-23-246Z-57k7Lm`,
`2026-10-07T11-38-53-153Z-PGsRGH`.
These IDs identify private receipts under `workspace/application-answer-eval/`;
they are not public artifact links.

### Prepare, 2026-10-06

| Experiment / path | Task results | Reported estimate | Mean / task | Coverage |
| --- | ---: | ---: | ---: | --- |
| Screen — Sonnet Low combined | 22 | $0.6810 | $0.0310 | Complete |
| Screen — Sonnet Medium combined | 22 | $0.7659 | $0.0348 | Complete |
| Screen — standalone Fit comparison, both Sonnet efforts | 44 | $1.1597 | $0.0264 | Complete |
| Screen — three Codex configurations, including standalone comparisons | 132 | Unknown | Unknown | No usable costs |
| Holdout — Sonnet Low combined | 60 | $1.9364 | $0.0323 | Complete |
| Holdout — Sonnet Low standalone Fit comparison | 60 | $1.5646 | $0.0261 | Complete |
| Holdout — Luna Medium + GPT-5.5 Medium split | 60 | Unknown | Unknown | No usable costs |
| Matched downstream check — ten applications, both brief sources, Resume/Cover and judges | Multiple stages | Unknown | Unknown | Usage not retained |

The Sonnet screen's full recorded benchmark estimate is **$2.6065**, and its
holdout is **$3.5010**, including standalone Fit comparisons. The commonly
quoted $0.6810 and $1.9364 cover only the combined Prepare path. The corrected
holdout split path has two calls per task. The earlier Codex screen also saved
standalone comparisons for the split configurations; those historical extra
calls stay in the cost inventory even though the current runner omits them.

Screen receipt IDs: `2026-10-06T20-24-25-015Z-ULyDK5` (Codex),
`2026-10-06T20-46-29-789Z-KQYc53` (Sonnet). Holdout:
`2026-10-06T21-23-44-031Z-BiozV8` (Sonnet),
`2026-10-06T21-26-39-060Z-QXGWYS` (Codex), under
`workspace/fit-assessment-eval/`.

### Older experiments and coverage gaps

The saved Resume prompt/effort, guidance, warning and slimming experiments
(`tailor-benchmark`), Cover prompt/base-letter/fact-check experiments
(`cover-benchmark`), matched downstream Prepare experiment, early private Fit
calibration, the v2/v3 Fit pilot/matrix/boundary experiments
(`fit-assessment-matrix`), initial Fit tests and early Tailor tests were inspected for numeric
usage fields. Their retained JSON does not contain input/output token counts or
provider dollar estimates. Their per-task and full-session costs are **unknown**.
Stored answer length, timing, file count and model name cannot recover hidden
reasoning, retries or cache behavior. File count is not a provider-call count.
The 2026-10-07 39-case Resume baseline (78 generations, 63 Astra fact-checks
across Opus 5.5 high and Sol 6.1 medium) retained no usage fields either.

Across the six Answers runs, paired grading, judge consensus and four Prepare
receipt directories, **$35.7473 is the known reported subtotal** for 840/1,600
usage entries (1,613 recorded attempts). It is not the total cost of all RoleFit
benchmarks. Missing OpenAI/recovery usage and older experiments are excluded.
The same 840 records have a Standard API cache-duration scenario of
$26.2102–$35.7473. No claim is made that this amount was billed separately.

## Pricing and calculation provenance

Current Standard rates per million tokens, checked 2026-10-07:

| Model | Fresh input | Cache read | Cache write | Output |
| --- | ---: | ---: | ---: | ---: |
| Claude Opus 5.5 | $4 | $0.20 | $5 (5m) / $8 (1h) | $20 |
| Claude Sonnet 5.5 | $2 | $0.20 | $2.50 (5m) / $4 (1h) | $10 |
| GPT-6.1 Sol | $2 | $0.10 | $2.50 | $10 |
| GPT-6 Astra | $10 | $1 | $12.50 | $50 |

Sources: [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing),
[OpenAI Sol model pricing](https://developers.openai.com/api/docs/models/gpt-6.1-sol),
[OpenAI Astra model pricing](https://developers.openai.com/api/docs/models/gpt-6-astra).
OpenAI rates are shown for reference; no missing usage was priced from them.

The existing `server/ai/providerUsage.ts` defines normalized input as fresh +
cache-read + cache-written tokens. Calculation therefore subtracts the two cache
subsets from total input, prices each category once, and adds output once.
Recorded output is used as supplied; no invented reasoning allowance is added.
For each task, sum actual recorded attempts first, then average across tasks.
Unknown inputs keep totals unknown; known subtotals are explicitly partial.

The local read-only reconciliation retained hashes of each cost source,
verified unique Answers result identities and the expanded 519/116 attempt
counts, and checked the category arithmetic. Raw receipts were not edited.
Future runs should retain usage, model, effort, cache breakdown/duration,
service tier and all attempts for generation and judges. This documentation
update does not change provider capture or promise universal CLI accounting.
