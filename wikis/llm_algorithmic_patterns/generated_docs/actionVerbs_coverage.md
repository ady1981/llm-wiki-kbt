# Basic Action Verbs for LLM — Coverage Proof

## Purpose

This document records the proof that the 21 `actionVerb`s of the `llm_algorithmic_patterns`
wiki already cover the complete space of *basic action verbs for LLM* found on the Internet,
and that — under the **extra-`promptTemplateVariable` criterion** — no new entity is warranted.

The extra-variable criterion: a verb should be promoted to its own first-class entity only if its
prompt template requires an **extra `promptTemplateVariable`** (a genuinely new input data item)
relative to the closest existing entity. A verb that merely reuses or renames the input variables of
an existing entity is a synonym/rename and is correctly folded into that entity.

## Sources

1. Seth Davis — *Prompt Thesaurus: 50 Action Verbs for Better LLM Outputs* —
   https://sethdavis.tech/til/prompt-thesaurus-50-action-verbs-for-better-llm-outputs
2. gl0bal01 — *AI Prompt Engineering Cheatsheet: Essential Action Verbs for Better Results* (60+ verbs, 9 categories) —
   https://gl0bal01.com/blog/ai-prompt-engineering-cheatsheet
3. learnenglish.com.np — *Master English Action Verbs for AI Prompt Engineering* (30+ verbs) —
   https://www.learnenglish.com.np/2026/04/english-action-verbs-ai-prompt-engineering.html
4. Bloom's Taxonomy action-verb lists (representative compilations) —
   https://www.kuraplan.com/guides/blooms-taxonomy-verbs , https://blog.classpoint.io/wp-content/uploads/Blooms-Taxonomy-Verbs-List.pdf ,
   https://www.educ.msstate.edu/sites/www.educ.msstate.edu/files/2026-03/blooms_taxonomy_action_verbs.pdf

## Complete master list (deduplicated, grouped)

| Group | Verbs |
| --- | --- |
| Analysis | analyze, examine, inspect, investigate, interpret, diagnose, compare, contrast, distinguish, critique, audit |
| Evaluation | evaluate, assess, judge, predict, forecast, rank, prioritize, grade, score |
| Classification | classify, categorize, group, label, tag |
| Extraction | retrieve, extract, parse, list, find, search, locate, isolate, filter |
| Generation | create, generate, write, compose, draft, design, formulate, devise, build, imagine, innovate |
| Synthesis | synthesize, combine, merge, compile, consolidate, integrate |
| Transformation | rewrite, translate, summarize, paraphrase, rephrase, condense, distill, expand, elaborate, simplify, adapt, convert, format, reformat, normalize, edit, revise |
| Organization | reorganize, sort, order, structure, outline, arrange |
| Fixing / optimizing | fix, debug, troubleshoot, optimize, improve, refine, enhance, streamline, refactor |
| Communication | answer, explain, describe, define, clarify, illustrate, justify, argue, solve |
| Recommendation | recommend, suggest |
| Verification | validate, verify, test, fact-check |
| Out-of-scope | research, investigate, explore, plan, schedule, orchestrate, coordinate, sequence, simulate, model, roleplay, chain, reflect, teach, guide |

## Coverage proof: internet verb → covering entity

The existing entities deliberately use **maximal genericity** (perspective evaluation criterion #5):
fewer, broader action entities, with variation captured in `essentialFeatures`/`accidentalFeatures`.
Their definitions and descriptions explicitly name the verbs they fold in. Evidence quotes below.

### Already an existing entity (exact match)

| Verb | Existing entity |
| --- | --- |
| analyze | `analyze` |
| answer | `answer` |
| brainstorm | `brainstorm` |
| classify (categorize, group, label, tag) | `classify` |
| create (generate, write, compose, draft, design, formulate, devise, build) | `create` |
| debug (diagnose, troubleshoot) | `debug` |
| document | `document` |
| evaluate (assess, judge, predict, rank, forecast, prioritize, grade) | `evaluate` — *"Covers evaluative actions such as predict and rank"* |
| fix | `fix` |
| identify | `identify` (`identify term`, `identify grouping name`) |
| list | `list` |
| optimize (improve, refine, enhance, streamline) | `optimize` |
| parse | `parse` |
| refactor | `refactor` |
| reorganize (sort, order, structure, outline, arrange) | `reorganize` |
| retrieve (find, search, locate) | `in-context retrieve` |
| review (critique) | `review` |
| rewrite | `rewrite` |
| synthesize (combine, merge, compile, consolidate, integrate) | `synthesis` |
| test | `test` |
| validate (verify, fact-check) | `validate` |

### Covered by folding (explicitly named inside an existing entity)

| Verb | Folding entity | Evidence quote |
| --- | --- | --- |
| compare, contrast | `analyze` | definition: *"…such as comparing, recommending, explaining, or critiquing"*; description: *"Covers interpretive actions such as compare, recommend, explain, and critique"* |
| recommend, suggest | `analyze` | same quote above; outputKind *"…comparison, recommendation, critique, or other reasoned output"* |
| explain, describe, define, clarify, interpret, examine, infer, conclude, justify | `analyze` | *"reasons over the input and produces an interpretation or explanation of its meaning"* |
| translate | `rewrite` | definition: *"such as translating between languages, summarizing, or paraphrasing"* |
| summarize, condense, distill, simplify | `rewrite` | same quote above |
| paraphrase, rephrase, edit, revise, expand, elaborate, adapt, convert, format, reformat, normalize | `rewrite` | *"transforms existing text into a new surface form while preserving its core content"* (inputKind `existing text`; `{form}` covers language/tone/format/length) |
| extract | `in-context retrieve` / `parse` | `in-context retrieve` definition: *"locates and extracts a relevant sub-part of the input"*; `parse` definition: *"…such as extracting fields into JSON or a key-value structure"* |
| isolate, filter | `in-context retrieve` | *"locates and extracts a relevant sub-part"* |
| solve | `answer` | produces a direct answer/solution to the posed question |
| illustrate | `create example` | composes a new example/illustration from a specification |
| argue, justify | `analyze` / `create` | reasoned or composed argumentative output |

### Out of scope (per `prompt engineering perspective of consideration` scope)

The perspective's `scope of consideration` excludes multi-step pipelines (RAG, chain-of-thought) and
interaction-structure patterns (Persona, Flipped Interaction). Hence:

| Verb | Reason for exclusion |
| --- | --- |
| research, investigate, explore | multi-step pipeline (search → read → synthesize), not an atomic single-step direct action |
| plan, schedule, orchestrate, coordinate, sequence, delegate | multi-step task-management pipelines |
| simulate, model, roleplay, teach, guide | interaction-structure / role-assumption patterns (out of scope) |
| chain, reflect | cross-cutting meta-cognitive capabilities — already represented by the `{reasoning_specification}` prompt variable present in every template, not standalone direct actions |

## Extra-variable test on the top weakly-covered candidates

The six verbs most commonly proposed as "missing" are each already folded into a broad parent.
They were tested for whether a dedicated entity would require an **extra `promptTemplateVariable`**:

| Candidate | Required inputs | Closest existing entity | Existing variables | Extra variable? |
| --- | --- | --- | --- | --- |
| translate | text + target language | `rewrite` | `{text}`, `{form}` | No — `{target_language}` renames `{form}` |
| summarize | text + length/format | `rewrite` | `{text}`, `{form}` | No — length/format = `{form}` |
| compare | items (+ dimension) | `analyze common features` + `analyze different features` (both take `{items}`); `aspectual analyze` (`{aspect}`) | `{items}`, `{aspect}` | No — compare is the union of two existing `{items}` leaves |
| extract | source + fields | `in-context retrieve` (`{query}`, `{source}`); `parse` (`{structure_specification}`) | `{query}`, `{source}`, `{structure_specification}` | No — `{fields}` ≈ `{query}`/`{structure_specification}` |
| predict | input + horizon | `evaluate` | `{input}` | No — horizon is a specification, not a new data item |
| recommend | options + criteria | `analyze` (`{input}`); `validate` (`{condition}`) | `{input}`, `{condition}` | No — `{criteria}` ≈ `{condition}`, `{options}` ≈ `{input}` |

## Existing promptTemplateVariable vocabulary

The semantic input slots already modeled across the 21 entities:

- **content**: `input`, `text`, `code`, `code_or_text`, `artifact`, `items`, `inputs`, `source`, `query`, `question`, `seed_input`, `description`, `subject`
- **specification**: `categories`, `form`, `aspect`, `condition`, `structure_specification`, `arrangement_specification`, `quality_objective`, `defect_description`, `symptom_description`, `documentation_specification`, `class_name`, `test_cases`, `expectations`
- **generic cross-cutting**: `retrieval_specification`, `reasoning_specification`, `output_format_specification` (present in every template)

## Conclusion

- The 21 existing `actionVerb`s **already cover** the complete space of basic atomic action verbs for LLM found on the Internet — either as exact entities, as explicitly documented folds, or with out-of-scope verbs excluded by the perspective's scope.
- Under the **extra-`promptTemplateVariable` criterion**, **no new entity is warranted**: no found verb requires a genuinely new input data item beyond the existing variable vocabulary.
- **Maintenance guidance**: a future verb should be promoted to a first-class entity only if it introduces a genuinely new `promptTemplateVariable` (input data item) not listed above. A verb that only renames or recombines existing variables remains a synonym correctly folded into its covering entity.
