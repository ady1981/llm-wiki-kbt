# LLM Prompt Template Variables — Internet Coverage Table

This table maps the **template-variable blocks** of the universal prompt template found in prompt-engineering literature and guides on the Internet onto the `promptTemplateVariables` of the `llm_algorithmic_patterns` wiki.

Every instantiable LLM algorithmic pattern in the wiki carries a `promptTemplate` whose variable blocks are listed in its `promptTemplateVariables`. The reference "universal prompt template" is synthesized as the consensus of several Internet frameworks (R.T.C.F.C., RAILS, Anthropic's 10-component framework, llmbestpractices canonical skeleton).

Coverage is judged by the semantic intension of each universal block, not by variable-name equality. A block is **covering** when at least one existing `promptTemplateVariable` can carry its content; the non-covering blocks are those with no such variable.

| Universal block (template variable) | Covered by existing `promptTemplateVariable`? | Covering `promptTemplateVariable` | Covering `promptTemplate` | Covering description |
| --- | --- | --- | --- | --- |
| role / persona | No | | | |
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
