# LLM Prompt Template Variables — Internet Coverage Table

This table maps the **template-variable blocks** of the universal prompt template found in prompt-engineering literature and guides on the Internet onto the `promptTemplateVariables` of the `llm_algorithmic_patterns` wiki.

Every instantiable LLM algorithmic pattern in the wiki carries a `promptTemplate` whose variable blocks are listed in its `promptTemplateVariables`. The reference "universal prompt template" is synthesized as the consensus of several Internet frameworks (R.T.C.F.C., RAILS, Anthropic's 10-component framework, llmbestpractices canonical skeleton).

Coverage is judged by the semantic intension of each universal block, not by variable-name equality. A block is **covering** when at least one existing `promptTemplateVariable` can carry its content — possibly **jointly** across several variables when the block's intension decomposes without remainder across them (as for `role / persona` below); the non-covering blocks are those with no such variable.

| Universal block (template variable) | Covered by existing `promptTemplateVariable`? | Covering `promptTemplateVariable` | Covering `promptTemplate` | Covering description |
| --- | --- | --- | --- | --- |
| role / persona | Yes | `retrieval_specification` (persona's domain knowledge) · `reasoning_specification` (persona's method / approach) · `output_format_specification` (persona's voice, register, relational-dyad rendering, role-level prohibitions) | all instantiable patterns | The identity label ("You are an expert X") fixes no response aspect by itself; the block's response-bearing content decomposes into the persona's knowledge, approach, and output voice/limits, each carried by one `*_specification` variable (see Notes) |
| task / objective | No (fixed instruction, not a variable) | | all instantiable patterns bind it as the fixed first line of their `promptTemplate` (the `triggerPhrase`) | |
| context / background | Yes | `retrieval_specification` | all instantiable patterns except `parse` | |
| input / content | Yes | `input` / `items` / `text` / `question` / `description` / `code_or_text` / `code` / `artifact` / `query` / `source` / `seed_input` / `inputs` | each instantiable pattern binds its own content variable | |
| reasoning / thinking | Yes | `reasoning_specification` | all instantiable patterns | |
| output format / schema | Yes | `output_format_specification` | all instantiable patterns | |
| constraints | No | | | |
| examples (few-shot) | No | | | |
| edge cases / missing info | No | | | |
| success / evaluation criteria | No | | | |
| self-critique loop / revision rubric | No | | | |

## Notes

- **`role / persona` — why covered.** A role/persona block ("You are a compassionate, non-judgmental grief counselor with 20 years of experience...") is a *speaker-position frame*, not an extra message dimension. Its identity label by itself fixes nothing about the produced response; every requirement it imposes travels through exactly three facets, each designated by an existing variable:
  1. domain knowledge / expertise → `retrieval_specification`;
  2. reasoning method / approach → `reasoning_specification`;
  3. voice, register, the relational dyad toward the user, and role-level prohibitions (e.g. "never offer a medical diagnosis") → `output_format_specification`, read as the specification of the whole response — its shape, style, and admissible content.

  Coverage is therefore **joint across the three `*_specification` variables**, not via a single dedicated variable. `parse` has no `retrieval_specification`; there the knowledge facet folds into `reasoning_specification`.
- **Trade-off accepted.** Joint coverage keeps the variable set small and generic (per the perspective's "maximal genericity" rule) at the cost of persona *atomicity* — the three facets are independent strings with no single token binding them to one coherent role. A pattern needing an atomic role can still bind a fixed role line into its fixed prompt text (e.g. the `triggerPhrase`) instead of exposing it as a variable.
- **Unchanged boundaries.** This update does not reopen the exclusion of Persona as a multi-step interaction-structure pattern. The remaining uncovered blocks (`constraints`, `examples (few-shot)`, `edge cases / missing info`, `success / evaluation criteria`, `self-critique loop / revision rubric`) stay uncovered: each is an *additional template section* whose content is not the natural designation of any existing variable. A persona's prohibition is covered only as the output facet of a persona frame, not as a general constraint mechanism.
