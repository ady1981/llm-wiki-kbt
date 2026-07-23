# Concerns

## Defects: Invalid YAML in primary schema file

**Observed defect:** One of the primary schema files is not valid YAML.

In `wikis_ontology_schema/primary_schema.yaml`, line:

```yaml
description: 'kind' can be only 'entity' or 'relation'
```

has conflicting quoting. When parsing all YAML files with a standard parser, one file out of 70 fails to parse. Until the canonical schema can be reliably loaded, higher guarantees are premature.

**Solution:** Fixed in version 0.1.1: quoting corrected.

---

## Defects: Wiki configurations reference non-existent files

**Observed defect:** In `ontology_schema_config.yaml`, the following files are referenced:

- `wikis_ontology_schema/foundational_schema.yaml`
- `wikis_ontology_schema/extra_relations_ontology_schema.yaml`

**Solution:** Fixed in version 0.1.1:
- Wiki configuration file renamed to `wiki_config.yaml`
- Paths for `items_schema` corrected in `wiki_config.yaml`

---

## Defects: Some entity files do not satisfy the declared contract

**Observed defect:** For example, `wikis/deepagents/entities/backend.yaml` and `checkpointer.yaml` contain only `description`. At minimum, `name`, `kind`, `schema`, and `definition` are required by project rules.

This is not merely cosmetic. Such files should become negative fixtures: tests must show precise diagnostic messages and prevent them from entering valid snapshots.

**Solution:** Fixed in version 0.1.1: entities completed with required data.

---

## Defects: Semantic error in `disjointWith`

**Observed defect:** In `extra_relations_schema.yaml`, the `disjointWith_schema` relation is declared transitive. Disjointness is symmetric, but not generally transitive:

- A does not overlap with B
- B does not overlap with C
- It does **not** follow that A does not overlap with C

Enforcing the current rule can generate false facts.

**Solution:** Fixed in version 0.1.1.

---

## Defects: Name-domain inconsistency

**Observed defect:** File `disjointUnionOf abstract, concrete.yaml` describes an entity by name,但 `domain` contains `aspected entity attribute`. This is either a data error or a signal that the name syntax has no formal meaning. The system must choose one approach and enforce the rule.

**Solution:** Fixed in version 0.1.1.

---

## Defects: `hasPart` direction reversed

**Observed defect:** In `aspect hasPart aspect feature.yaml`, `domain` is `aspect feature` and `range` is `aspect`, while the schema defines `hasPart` as the inverse of `partOf`, where the whole should be in `domain` and the part in `range`.

**Solution:** Fixed in version 0.1.1.

---

## Defects: Central conceptual triad inconsistent with type system

**Observed defect:** Documentation names primary categories as `entity`, `attribute`, `relation`, but `kind` only allows `entity` and `relation`. Attributes exist as fields within objects, not as first-class items.

Two valid approaches exist:
- Treat attributes as values/fields and update the triple phrasing
- Make `attribute`/`quality` a first-class entity with its own schema and semantics

Keeping both statements simultaneously is invalid: it creates different world models for humans and machines.

**Solution:** Fixed in version 0.1.1 with the following addition:

> The fix to the Nicolai Hartmann's ontology in the `meta_ontology`: we use only two primary `kind`s (`entity` and `relation`) and consider entity's attribute as key inside the entity and therefore the extra attributes should be specified inside JSONSchema in the extra entities schemas (as part of essential or accidental attributes).

---

## Undefined semantics: Arrays in `domain` and `range`

**Observed defect:** It is unclear what it means for a relation to have multiple elements in `domain` or `range`.

**Solution:** Fixed in version 0.1.1 with the following addition:

> The aggregation meaning of the entities in the `domain` (`range`) should be described.

---

## Undefined semantics: `is_correct` field ambiguity

**Observed defect:** The field mixes assertion content with its verification status. When `is_correct: false`, it is unclear whether a negative fact, rejected hypothesis, extraction error, or human judgment is stored.

**Solution:**
- Explanation:
  - This field is added specifically for prompt engineering: generating its value forces the LLM model to reconsider the correctness of generated data
  - It is understood that in the target state, entities cannot have data with status `is_correct: false`

---

## Undefined semantics: Inheritance without formal merge algorithm

**Observed defect:** The rule "values are idempotent, overwrite forbidden" sounds safe but does not define:

- Whether arrays are compared as sequences or sets
- What happens in diamond inheritance
- Whether missing values represent inheritance or unknown state
- Where schema inheritance ends and instance data begins
- What diagnostic is issued on conflict

This must be described as a deterministic compilation function and covered by golden tests.

**Solution:** Explanation provided:
- The general idea is clear to both humans and LLMs. If ambiguity causes implementation problems in the future, the idea can be refined.

---

## Undefined semantics: Mutable knowledge vs. overwrite prohibition

**Observed defect:** Real knowledge changes over time. The overwrite prohibition is useful for preserving history but requires a change model:

- New immutable assertions
- `validFrom` / `validTo`
- `supersedes` / `retracts`
- Versioned sources
- Recomputation of dependent inferences

Without this, the system either accumulates contradictory records uselessly or violates its own prohibition.

**Solution:** Explanation provided:
- Only existing values in parent entities may not be changed. No reasons are identified that would lead to accumulation of contradictory data without meaning.

---

## Undefined semantics: Missing system properties

**Solution:** No solution or explanation required.

---

## Undefined semantics: Risk of duplicating inverse relations

**Solution:** No solution or explanation required.

---

## Undefined semantics: Risk of "formality only on the surface"

**Observed defect:** Rich information resides in `description` fields, not represented as attributes or relations. Agents must re-extract it from prose, making it probabilistic again. For each guaranteed use case, a minimum set of formal facts must be defined; the rest may remain human-readable description.

**Solution:**
- Explanation: In the target state, all attributes and relations of an entity should be computable from:
  - The entity's `description`
  - The wiki's `perspective of consideration`
  - The `meta ontology`

---

## Terminology: "Ontology" terminology without qualification

**Observed defect:** The word "ontology" is acceptable for this project only if qualified as "experimental/lightweight/proto-ontology". Words like "formal", "foundational", and "universal" currently make stronger promises than the artifact can fulfill.

**Solution:** Fixed in version 0.1.1 with the following addition:

> `wikis/meta_ontology` - a folder with a foundational proto-ontology

---

## Major ontological issues: `entity`, `attribute`, and `relation` do not form a consistent triad

**Observed defect:**
1. If `attribute` exists as an independent primary category, why does it lack `kind: attribute`?
2. If `attribute` is a kind of `entity`, why is it listed beside `entity` in documentation?
3. If `relation` is an item, is it also an `entity` in the sense of "Ideal or Real Being"?

Current system allows three interpretations simultaneously:
- **A**: `item = entity | relation`; `attribute` is a field
- **B**: `being = entity | attribute | relation`
- **C**: `attribute` also written as `entity`

This is not just a naming issue—the answer determines whether `attribute` can have identity, own attributes, provenance, time, and relations.

**Recommendation:** Use neutral terms like `resource/type/individual/predicate/assertion/value` in the metamodel and define ontological categories in a separate upper profile.

**Solution:** Explanations:
1. `attribute` is not defined as an independent primary category
2. `attribute` is not a kind of `entity`; it is a data element describing an entity. All ideas about `attribute` as a kind of entity are allowed.
3. `relation` is an item, but not an `entity` in the sense that `relation` is not an "Ideal or Real Being"
4. Interpretation **A** is correct
5. `attribute` cannot have identity or own attributes and must be defined via schema extension

---

## Major ontological issues: Schema, class, and individual mixed

**Observed defect:** Examples contain at least three levels:

```
cat_schema → cat → Alice
```

But `cat` and `Alice` have the same `kind: entity`; the class role appears only via `Alice instanceOf cat`. No separate Type/Individual distinction exists.

**Solution:** Explanations:
- By the chosen ontology design, no separate Type/Individual distinction is intentional: in the modeled worlds, it is impossible to distinguish between Real and Imaginary entities

---

## Major ontological issues: Perspective components erroneously reduced to `partOf`

**Observed defect:** `Viewpoint`, `purpose`, `methodology`, and `evaluation criteria` could be specification fields, dependent information objects, roles, or parameters. It is not proved that all are parts in a single mereological sense.

**Solution:** Explanations:
- Reason for treating `viewpoint`, `purpose`, `methodology`, and `evaluation criteria` as parts of `perspective of consideration`: Entities and relations of a wiki are computed from a fixed `perspective of consideration` instance. This instance naturally contains aspects conveniently described via descriptive elements: `viewpoint`, `purpose`, `methodology`, and `evaluation criteria`. Since we already have the `perspective of consideration` instance, these descriptive elements are extracted as parts.

---

## Major ontological issues: Essential/accidental requires identity and modality

**Observed defect:** Calling an attribute `essential` asserts that its bearer cannot remain the same kind/individual without that attribute. This requires:

- Which identity is considered
- Type or individual level
- Modal necessity
- Temporal persistence
- Context/classification
- Criterion for "no longer being the same"

None of this is formally specified. Thus, the essential/accidental split is currently a human annotation, not a computable ontology.

Furthermore, the `disjointUnionOf essential attribute, accidental attribute` relation lacks `subclassOf` axioms and executable union semantics.

**Solution:** This concern is unclear and requires clarification. Without clarification, no solution or explanation is needed.

---

## Major ontological issues: Identity declared as relation, but criteria missing

**Observed defect:** `sameIdentityAs` mixes:
- Two terms for one concept
- Two records about one individual
- Identity of two concepts
- Synonymy

These are distinct relations.

**Solution:** Explanations:
- By the chosen ontology design, all these cases fall under one relation type: `sameIdentityAs`

---

## Major ontological issues: Logical coherence not ensured

**Observed blockers:**
1. `disjointWith` incorrectly declared transitive
2. `intended root partition` contains incorrect `domain`
3. `hasPart` inverse duplicated and reversed in one case
4. Key entities lack `kind`/`schema`/`definition`
5. Configs reference non-existent schema filenames
6. Primary schema file fails YAML parsing
7. Relation instances fail declared inherited requirements if `hasAttribute` truly means obligation

**Solution:** Explanations:
1. Fixed in version 0.1.1
2. This concern is unclear and requires clarification
3. `hasPart` is intentionally duplicated to simplify LLM-model reasoning
4. Fixed in version 0.1.1
5. Fixed in version 0.1.1
6. Fixed in version 0.1.1
7. This concern requires clarification and elaboration

---

## Major ontological issues: `abstract`/`concrete` not defined ontologically

**Observed defect:** Current definitions:

- `abstract` — class with axiomatic lack of direct instances
- `concrete` — class capable of having direct instances whose instances exist in some environment

This is the `abstract class` vs `instantiable/concrete class` distinction from software modeling, not the standard `abstract` vs `concrete entities` distinction.

**Counterexamples:**
1. `Number` class has instances (2, 3), so becomes `concrete` by current rule, though numbers are typical abstract objects
2. `Unicorn` class without current instances becomes `abstract`, though its instances are envisioned as possible living beings
3. Temporarily empty `Living dodo` class changes its upper category due to extinction
4. Logically impossible `Round square` class appears `abstract` only because empty
5. A concrete stone or number 2 themselves are not `class` entities and lack clear placement in this dichotomy

Consequently, the definition is not invariant over time, data incompleteness, or actual/possible distinction.

**Solution:** Fixed in version 0.1.1: "abstract" renamed to "meta entity"

---

## Stress-tests: Part 1

**Test cases:**
1. Stone class, specific stone (focus on physical individual, matter, persistence)
2. Number class, number 2
3. Pythagorean theorem
4. Mass of a stone
5. Temperature 273.15°K at 12:00 2024-01-15
6. Meeting of two people
7. Fire continues for one hour
8. Person becomes student
9. Disease in a person

**Solution:** Explanations:
1. See [`stone.yaml`](../../wikis/physical%20universe%20for%20scientist/entities/stone.yaml)
2. See [`number two.yaml`](../../wikis/physical_universe_for_scientist/entities/number two.yaml)
3. See [`Pythagorean theorem.yaml`](../../wikis/physical_universe_for_scientist/entities/Pythagorean theorem.yaml)
4. See `stone_schema` in [`extra_entities_schema.yaml`](../../wikis/physical_universe_for_scientist/schemas/extra_entities_schema.yaml), `granite_stone` in [`examples_1.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_1.yaml)
5. See [`examples_2.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_2.yaml)
6. See [`examples_4.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_4.yaml)
7. See [`examples_5.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_5.yaml)
8. See [`examples_7.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_7.yaml)
9. See [`examples_8.yaml`](../../wikis/physical_universe_for_scientist/examples/examples_8.yaml)