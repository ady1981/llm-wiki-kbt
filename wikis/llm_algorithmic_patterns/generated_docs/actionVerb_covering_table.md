# LLM Action Verbs — Internet Coverage Table

This table maps the basic LLM **action verbs** found in prompt-engineering literature and guides on the Internet onto the existing `actionVerb` entities of the `llm_algorithmic_patterns` wiki.

Existing `actionVerb` values (the covering set): `analyze`, `answer`, `brainstorm`, `classify`, `create`, `debug`, `decompose`, `document`, `evaluate`, `fix`, `identify`, `list`, `optimize`, `parse`, `refactor`, `reorganize`, `retrieve`, `review`, `rewrite`, `synthesize`, `test`, `validate`.

Coverage is judged by the semantic intension of each existing action verb (as stated in its entity `definition`/`description`), not by verb string equality.

Column `What values types to set to the `promptTemplateVariables`?` lists, for the covering action verb, the concrete `promptTemplateVariables` names from its entity file together with the value type / kind each must receive. The three `*_specification` variables are optional per-pattern specifiers: `retrieval_specification` (what to retrieve), `reasoning_specification` (how to reason), `output_format_specification` (the output shape).

| Internet actionVerb | Covered by existing actionVerb? | Covering actionVerb | What values types to set to the `promptTemplateVariables`? |
| --- | --- | --- | --- |
| **Analysis & Understanding** | | | |
| analyze | Yes | analyze | `input` (text/items to reason over); `retrieval_specification`, `reasoning_specification`, `output_format_specification` (optional spec strings) |
| examine | Yes | analyze | `input` (material to scrutinize); `reasoning_specification` (what to look for); `output_format_specification` |
| interpret | Yes | analyze | `input` (ambiguous/meaning-bearing content); `reasoning_specification` (significance asked); `output_format_specification` |
| compare | Yes | analyze | `input` (items to compare); `reasoning_specification` (comparison criteria); `output_format_specification` |
| contrast | Yes | analyze | `input` (items to contrast); `reasoning_specification` (dimensions of difference); `output_format_specification` |
| critique | Yes | analyze | `input` (artifact to critique); `reasoning_specification` (critique criteria); `output_format_specification` |
| investigate | Yes | analyze | `input` (subject to investigate); `reasoning_specification` (questions to answer); `output_format_specification` |
| diagnose | Yes | debug | `artifact` (system/artifact with a defect); `symptom_description` (observed symptoms); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| distinguish | Yes | analyze | `input` (items to tell apart); `reasoning_specification` (bounding criteria); `output_format_specification` |
| assess | Yes | evaluate | `input` (subject to assess); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Creation & Generation** | | | |
| create | Yes | create | `description` (spec of what to compose); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| generate | Yes | create | `description` (spec/requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| write | Yes | create | `description` (topic/requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| compose | Yes | create | `description` (subject/requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| draft | Yes | create | `description` (initial-version requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| develop | Yes | create | `description` (idea to expand); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| design | Yes | create | `description` (planned structure/solution requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| formulate | Yes | create | `description` (idea/rule/solution to express precisely); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| devise | Yes | create | `description` (requirements for a new solution); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| build | Yes | create | `description` (components/spec to assemble); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| construct | Yes | create | `description` (components/spec to construct); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| compile | Yes | synthesize | `inputs` (sources to assemble); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| synthesize | Yes | synthesize | `inputs` (multiple sources to combine); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Explanation & Teaching** | | | |
| explain | Yes | analyze | `input` (concept to explain); `reasoning_specification` (audience/depth); `output_format_specification` |
| describe | Yes | analyze | `input` (thing to describe); `reasoning_specification` (detail level); `output_format_specification` |
| clarify | Yes | analyze | `input` (ambiguous content); `reasoning_specification` (what to disambiguate); `output_format_specification` |
| illustrate | Yes | analyze | `input` (concept); `reasoning_specification` (examples wanted); `output_format_specification` |
| demonstrate | Yes | create | `description` (method/claim to show); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| teach / guide | Yes | analyze | `input` (subject to teach); `reasoning_specification` (pedagogy), `output_format_specification` |
| define | Yes | identify | `description` (term to define); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| outline | Yes | decompose | `input` (material to outline); `reasoning_specification` (structure); `output_format_specification` |
| summarize | Yes | rewrite | `text` (material to compress); `form` (target summary form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| simplify | Yes | rewrite | `text` (material to make simpler); `form` (target simplicity); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| elaborate | Yes | create | `description` (content to expand); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| break down | Yes | decompose | `input` (whole to break apart); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Problem-Solving** | | | |
| solve | Yes | create | `description` (problem to solve); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| troubleshoot | Yes | debug | `artifact` (faulty artifact); `symptom_description` (symptoms); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| debug | Yes | debug | `artifact` (artifact with defect); `symptom_description` (observed defect); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| fix | Yes | fix | `code_or_text` (existing code/text); `defect_description` (what to correct); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| resolve | Yes | fix | `code_or_text` (existing code/text); `defect_description` (issue to resolve); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| optimize | Yes | optimize | `code_or_text` (existing code/text); `quality_objective` (target quality); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| improve | Yes | optimize | `code_or_text` (existing code/text); `quality_objective` (improvement goal); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| refine | Yes | optimize | `code_or_text` (existing code/text); `quality_objective` (refinement goal); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| streamline | Yes | reorganize | `text` (material to streamline); `arrangement_specification` (target arrangement); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| transform | Yes | rewrite | `text` (existing text); `form` (target form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| convert | Yes | rewrite | `text` (existing content); `form` (target representation/format); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| adapt | Yes | rewrite | `text` (existing content); `form` (target audience/purpose); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| modify | Yes | rewrite | `text` (existing content); `form` (desired change); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| refactor | Yes | refactor | `code` (existing code); `quality_objective` (internal-structure goal); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Information Processing** | | | |
| extract | Yes | retrieve | `query` (what to pull out); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| organize | Yes | reorganize | `text` (material to arrange); `arrangement_specification` (target order); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| structure | Yes | reorganize | `text` (material to structure); `arrangement_specification` (target hierarchy); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| format | Yes | rewrite | `text` (existing content); `form` (target output format); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| condense | Yes | rewrite | `text` (material to shorten); `form` (target brevity); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| expand | Yes | create | `description` (content to expand); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| translate | Yes | rewrite | `text` (source language text); `form` (target language/form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| paraphrase | Yes | rewrite | `text` (existing text); `form` (restated form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| rewrite | Yes | rewrite | `text` (existing text); `form` (target form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| edit | Yes | fix | `code_or_text` (existing content); `defect_description` (what to correct); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| revise | Yes | rewrite | `text` (existing text); `form` (improved version); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| fact-check | Yes | validate | `input` (claims to check); `condition` (correctness condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Reasoning & Logic** | | | |
| reason | Yes | analyze | `input` (proposition to reason over); `reasoning_specification` (reasoning mode); `output_format_specification` |
| deduce | Yes | analyze | `input` (premises); `reasoning_specification` (logical derivation); `output_format_specification` |
| infer | Yes | analyze | `input` (evidence); `reasoning_specification` (supported conclusion); `output_format_specification` |
| conclude | Yes | analyze | `input` (evidence to conclude from); `reasoning_specification` (conclusion drawn); `output_format_specification` |
| predict | Yes | evaluate | `input` (subject to forecast); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| calculate | No | (nearest: evaluate) | `input` (values to compute); `reasoning_specification` (computation steps); `output_format_specification` |
| determine | Yes | analyze | `input` (question/material); `reasoning_specification` (determination sought); `output_format_specification` |
| validate | Yes | validate | `input` (subject to check); `condition` (stated condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| verify | Yes | validate | `input` (subject to check); `condition` (correctness condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| justify | Yes | evaluate | `input` (decision to justify); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| argue | Yes | analyze | `input` (thesis/position); `reasoning_specification` (argument structure); `output_format_specification` |
| **Creative Tasks** | | | |
| brainstorm | Yes | brainstorm | `seed_input` (theme/seed to generate from); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| ideate | Yes | brainstorm | `seed_input` (theme/seed); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| imagine | Yes | create | `description` (scenario to envision); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| innovate | Yes | brainstorm | `seed_input` (problem to innovate on); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| conceive | Yes | create | `description` (idea to conceive); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| invent | Yes | create | `description` (new item to invent); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| reimagine | Yes | rewrite | `text` (existing content); `form` (reimagined form); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| roleplay / simulate | No | (nearest: create) | `description` (scenario/role); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| model | Yes | create | `description` (system/behavior to represent); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| visualize | No | (nearest: create) | `description` (concept to visualize); `output_format_specification` (image format) |
| prototype | Yes | create | `description` (early version requirements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Research & Discovery** | | | |
| research | Yes | retrieve | `query` (topic to investigate); `source` (source set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| explore | Yes | retrieve | `query` (what to explore); `source` (source set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| search | Yes | retrieve | `query` (search terms); `source` (corpus); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| find | Yes | retrieve | `query` (target item); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| discover | Yes | retrieve | `query` (what to discover); `source` (source set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| trace | Yes | identify | `description` (dependency/event to follow); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| track | Yes | identify | `description` (item to track); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| locate | Yes | retrieve | `query` (specific item); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| gather | Yes | list | `query` (what to collect); `source` (source set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Process & Coordination** | | | |
| iterate | Yes | optimize | `code_or_text` (existing content); `quality_objective` (iteration goal); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| prioritize | Yes | evaluate | `input` (items to order); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| decompose | Yes | decompose | `input` (whole to break down); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| sequence | Yes | reorganize | `text` (material to order); `arrangement_specification` (target sequence); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| coordinate | Yes | reorganize | `text` (parts to coordinate); `arrangement_specification` (target arrangement); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Verification & Validation** | | | |
| test | Yes | test | `artifact` (artifact under test); `test_cases` (cases); `expectations` (expected behavior); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| verify | Yes | validate | `input` (subject to check); `condition` (correctness condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| validate | Yes | validate | `input` (subject to check); `condition` (stated condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| check | Yes | validate | `input` (subject to check); `condition` (condition to satisfy); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| confirm | Yes | validate | `input` (subject to check); `condition` (condition to establish); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| audit | Yes | review | `artifact` (system/artifact to audit); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| review | Yes | review | `artifact` (artifact to critique); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| proofread | No | (nearest: validate) | `input` (text to proofread); `condition` (grammar/consistency rules); `output_format_specification` |
| **Extraction & Retrieval** | | | |
| extract | Yes | retrieve | `query` (what to pull out); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| identify | Yes | identify | `description` (feature/pattern to find); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| list | Yes | list | `query` (criterion/query); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| collect | Yes | list | `query` (what to collect); `source` (source set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| capture | Yes | retrieve | `query` (what to preserve); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| select | Yes | classify | `input` (items to choose from); `categories` (selection criteria); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| filter | Yes | list | `query` (criterion to filter by); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| retrieve | Yes | retrieve | `query` (what to find); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| parse | Yes | parse | `input` (unstructured input); `structure_specification` (target grammar/format); `reasoning_specification`, `output_format_specification` |
| tabulate | Yes | list | `query` (what to arrange); `source` (source content); `output_format_specification` (table format) |
| index | Yes | list | `query` (what to index); `source` (source content); `output_format_specification` (reference structure) |
| catalogue | Yes | list | `query` (what to record); `source` (source content); `output_format_specification` (catalogue form) |
| enumerate | Yes | list | `query` (what to enumerate); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| itemize | Yes | list | `query` (what to itemize); `source` (source content); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Comparison & Relationship** | | | |
| compare | Yes | analyze | `input` (items to compare); `reasoning_specification` (criteria); `output_format_specification` |
| contrast | Yes | analyze | `input` (items to contrast); `reasoning_specification` (dimensions of difference); `output_format_specification` |
| differentiate | Yes | analyze | `input` (similar items to tell apart); `reasoning_specification` (bounding criteria); `output_format_specification` |
| relate | Yes | analyze | `input` (elements to connect); `reasoning_specification` (connection kind); `output_format_specification` |
| cross-check | Yes | validate | `input` (items to cross-check); `condition` (consistency condition); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| benchmark | Yes | evaluate | `input` (subject to benchmark); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| rank | Yes | evaluate | `input` (items to rank); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| cluster | Yes | classify | `input` (items to group); `categories` (similarity criteria); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| classify | Yes | classify | `input` (text to categorize); `categories` (predefined label set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| categorize | Yes | classify | `input` (text to categorize); `categories` (predefined label set); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| associate | Yes | analyze | `input` (items to connect); `reasoning_specification` (connection kind); `output_format_specification` |
| **Synthesis & Integration** | | | |
| synthesize | Yes | synthesize | `inputs` (multiple sources); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| integrate | Yes | synthesize | `inputs` (material to incorporate); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| consolidate | Yes | synthesize | `inputs` (overlapping material); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| reconcile | Yes | synthesize | `inputs` (conflicting material); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| unify | Yes | synthesize | `inputs` (separate elements); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| combine | Yes | synthesize | `inputs` (material to join); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| merge | Yes | synthesize | `inputs` (sources/versions to merge); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Planning & Process** | | | |
| plan | Yes | decompose | `input` (goal to plan); `reasoning_specification` (steps); `output_format_specification` |
| schedule | No | (nearest: decompose) | `input` (tasks); `reasoning_specification` (time assignment); `output_format_specification` |
| decompose | Yes | decompose | `input` (large task/whole); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| estimate | Yes | evaluate | `input` (subject to estimate); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Decision-Making** | | | |
| recommend | Yes | analyze | `input` (options to assess); `reasoning_specification` (recommendation criteria); `output_format_specification` |
| decide | Yes | evaluate | `input` (options to decide on); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| prioritize | Yes | evaluate | `input` (items to order); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| shortlist | Yes | evaluate | `input` (many options); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| eliminate | Yes | classify | `input` (options to filter); `categories` (elimination criteria); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| weigh | Yes | evaluate | `input` (options to balance); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Answering** | | | |
| answer | Yes | answer | `question` (the question); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| respond | Yes | answer | `question` (prompt/question); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| report | Yes | answer | `question` (what to report); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Documentation** | | | |
| document | Yes | document | `artifact` (artifact to document); `documentation_specification` (what to document); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| comment | Yes | document | `artifact` (code/artifact); `documentation_specification` (comment style); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Reorganizing** | | | |
| reorganize | Yes | reorganize | `text` (existing text); `arrangement_specification` (target arrangement); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| restructure | Yes | reorganize | `text` (existing text); `arrangement_specification` (new structure); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| group | Yes | classify | `input` (items to group); `categories` (grouping criteria); `retrieval_specification`, `reasoning_specification`, `output_format_specification` |
| **Non-action / weak / ambiguous words** | | | |
| understand | No | (not an action verb — rewrite as analyze/explain) | — |
| process | No | (ambiguous — rewrite as parse/transform/validate) | — |
| ingest | No | (ambiguous — rewrite as retrieve + synthesize) | — |
| handle | No | (ambiguous — rewrite as analyze/process/validate) | — |
| think about | No | (weak — rewrite as analyze) | — |
| discuss | No | (weak — rewrite as analyze/evaluate) | — |
| explore | No | (weak unless scoped — rewrite as retrieve/analyze) | — |
| improve | No | (needs objective — rewrite as optimize) | — |
| continue | No | (needs direction — rewrite as develop/create) | — |
| concise | No | (output modifier, not an action verb) | — |
| comprehensive | No | (output modifier, not an action verb) | — |
| structured | No | (output modifier, not an action verb) | — |

---

## Notes

- **Coverage basis.** "Covered" means the internet verb's intent is expressible by an existing wiki `actionVerb` entity and its `promptTemplateVariables`. Some verbs (e.g. `translate`, `summarize`, `paraphrase`) are *semantically* covered by a broader existing verb (`rewrite`) even though the string differs.
- **Shared pattern.** Most existing patterns share the common variable block `retrieval_specification`, `reasoning_specification`, `output_format_specification`; the table repeats the covering entity's actual variable names (e.g. `input`, `text`, `artifact`, `query` + `source`, `condition`) so the value *types* are clear.
- **No new patterns created.** Verbs marked `No` are not added as new entities; the table records them so they can be recognized as covered by the closest existing verb or consciously deferred. Adding new `actionVerb` entities for genuinely uncovered verbs (e.g. `calculate`, `simulate`) is out of scope for this table.

## Sources consulted (Internet)

- gl0bal01 — *AI Prompt Engineering Cheatsheet: Essential Action Verbs* (8 categories, 60+ verbs) — <https://gl0bal01.com/blog/ai-prompt-engineering-cheatsheet>
- TABARC-Code — *LLM-Instruction-Keywords* (24 categories, ~150 verbs; full text) — <https://github.com/TABARC-Code/LLM-Instruction-Keywords>
- kevinamiri — *InstructGPT Prompts: Useful verbs* (GitHub) — <https://github.com/kevinamiri/Instructgpt-prompts>
- N. Siddiqui (Plain English) — *50 Verbs That You Can Use In ChatGPT Prompts* — <https://ai.plainenglish.io/50-verbs-that-you-can-use-in-chatgpt-prompts-da6abe5280af>
- Salt Shaker Press — *Prompt Engineering: 100 Power Verbs* — <https://saltshakerpress.blogspot.com/2025/09/prompt-engineering.html>
- Tulane Library — *Top 20 Action Verbs for Drafting Dynamic Prompts* — <https://libguides.tulane.edu/AI/prompts>
- S. Faghani (LinkedIn) — *50 action verbs* — <https://www.linkedin.com/posts/sinafaghani84_ai-promptengineering-chatgpt-activity-7325816373832531970-gf83>
- Google AI Essentials (Coursera) — *create, summarize, classify, extract, translate, edit, solve* — <https://www.coursera.org/learn/google-ai-essentials/supplement/lRyof/prompts-for-different-purposes>
- StudyRaid — *Using Verbs and Action Words Effectively* (agency ladder, formatting verbs) — <https://app.studyraid.com/en/read/110737/5045274/using-verbs-and-action-words-effectively>
- Frontiers in Education — *A Pragmatic Master List of Action Verbs for Bloom's Taxonomy* (47 university verb lists) — <https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2020.00107/full>
- Bloom's Taxonomy cognitive-domain verb list (UMB PDF) — <https://ftp.mdpoison.com/media/umb/af/iespa/assessment/bpag-2021/blooms_taxonomy_verb_list.pdf>
- BetterPrompt — *Replace Directions with Task Formulation and Actions* — <https://betterprompt.com/en-us/prompt/task>
- RehanRC — *Mastering Imperative Prompts: A Command-Driven Guide* — <https://rehanrc.com/Command-Verb-Prompting-Guide/Imperative_Verbs_in_Large_Language_Models_RADICAL.html>
- otterly.space — *Talking to AI effectively – the power of the right words in prompts* — <https://otterly.space/en/blog/article/ai-words-prompts>
