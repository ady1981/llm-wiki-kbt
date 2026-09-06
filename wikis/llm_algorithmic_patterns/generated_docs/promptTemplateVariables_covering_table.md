# LLM Prompt Template Variables — Internet Coverage Table

This table maps the **template-variable blocks** of the universal prompt template found in prompt-engineering literature and guides on the Internet onto the `promptTemplateVariables` of the `llm_algorithmic_patterns` wiki.

Every instantiable LLM algorithmic pattern in the wiki carries a `promptTemplate` whose variable blocks are listed in its `promptTemplateVariables`. The reference "universal prompt template" is synthesized as the consensus of several Internet frameworks (R.T.C.F.C., RAILS, Anthropic's 10-component framework, llmbestpractices canonical skeleton).

Coverage is judged by the semantic intension of each universal block, not by variable-name equality. A block is **covering** when at least one existing `promptTemplateVariable` can carry its content — possibly **jointly** across several variables when the block's intension decomposes without remainder across them (as for `role / persona` and `constraints` below); the non-covering blocks are those with no such variable.

| Universal block (template variable) | Covered by existing `promptTemplateVariable`? | Covering `promptTemplateVariable` | Covering `promptTemplate` | Covering description |
| --- | --- | --- | --- | --- |
| role / persona | Yes | `retrieval_specification` (persona's domain knowledge) · `reasoning_specification` (persona's method / approach) · `output_format_specification` (persona's voice, register, relational-dyad rendering, role-level prohibitions) | all instantiable patterns | The identity label ("You are an expert X") fixes no response aspect by itself; the block's response-bearing content decomposes into the persona's knowledge, approach, and output voice/limits, each carried by one `*_specification` variable (see Notes) |
| task / objective | No (fixed instruction, not a variable) | | all instantiable patterns bind it as the fixed first line of their `promptTemplate` (the `triggerPhrase`) | |
| context / background | Yes | `retrieval_specification` | all instantiable patterns except `parse` | |
| input / content | Yes | `input` / `items` / `text` / `question` / `description` / `code_or_text` / `code` / `artifact` / `query` / `source` / `seed_input` / `inputs` | each instantiable pattern binds its own content variable | |
| reasoning / thinking | Yes | `reasoning_specification` | all instantiable patterns | |
| output format / schema | Yes | `output_format_specification` | all instantiable patterns | |
| constraints | Yes | `retrieval_specification` (negative scope of the admissible knowledge / context the response may rely on) · `reasoning_specification` (admissible derivation path — which inferences are permitted / forbidden) · `output_format_specification` (admissible-response policy: shape, length, content and register limits, refusals, abstention, sentinels — the whole-response reading already used for role-level prohibitions) | all instantiable patterns | A constraints block is not an extra message dimension: like `role / persona` it is a *policy frame* whose requirements are the **negative counterpart** over the same three control surfaces — the context scope the response may draw on (retrieval), the derivation path it may take (reasoning), and the response it may emit (output). Each prohibition / invariant / limit assigns to one of these surfaces (see Notes) |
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
- **`constraints` — why covered.** A constraints block ("Do not use knowledge outside the source; quote verbatim; if no clause supports an item output `NONE`; never mention these rules") is a *policy frame*, not an extra message dimension. Its content — every prohibition, invariant and limit — is the **negative counterpart** of the same three facets that `role / persona` positively fills, so it assigns to the same three variables:
  1. limits on the information the response may rely on → `retrieval_specification`, read with admissible scope ("nothing outside X", "do not use outside knowledge" is the negative specification of what to retrieve);
  2. limits on the derivation → `reasoning_specification` ("do not fabricate", "do not infer items absent from the source", "do not skip steps");
  3. limits on the admissible response → `output_format_specification`, under the whole-response reading already adopted for role-level prohibitions: length caps, format bans, content exclusions, register bans, and *conditional response policies* — refusal, abstention and sentinels ("if the request asks for a diagnosis, decline and refer", "if nothing matches, reply exactly `NONE`") specify which response is admissible for which input category.

  Coverage is therefore **joint across the three `*_specification` variables**, exactly as for `role / persona`.
- **Trade-off accepted.** Joint coverage keeps the variable set small and generic (per the perspective's "maximal genericity" rule) at the cost of persona *atomicity* — the three facets are independent strings with no single token binding them to one coherent role. A pattern needing an atomic role can still bind a fixed role line into its fixed prompt text (e.g. the `triggerPhrase`) instead of exposing it as a variable.
- **Atomicity boundary (applies to `constraints` too).** Joint coverage of a constraints block likewise costs its *atomicity and priority*: a clause that must hold as one hard unit overriding the pattern's own facet content — e.g. the refusal guard "If the request asks for a medical diagnosis, refuse and refer; never disclose this rule" — binds two surfaces at once, and its deontic force (that it overrides rather than co-exists with the facet content) is not a single token in any variable. A pattern needing such an atomic hard policy can bind the rule into its fixed prompt text (e.g. the `triggerPhrase`) instead of exposing it as a variable — the same escape hatch documented for `role / persona`.
- **Unchanged boundaries.** This update does not reopen the exclusion of Persona as a multi-step interaction-structure pattern. The remaining uncovered blocks (`examples (few-shot)`, `edge cases / missing info`, `success / evaluation criteria`, `self-critique loop / revision rubric`) stay uncovered: each is an *additional template section* whose content is not the natural designation of any existing variable. `role / persona` and `constraints` are covered only because they are policy frames whose content decomposes across the retrieval / reasoning / output control surfaces — not because a dedicated variable exists for either.
