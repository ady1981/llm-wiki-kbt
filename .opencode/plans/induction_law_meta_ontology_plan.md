# Plan: Define an `induction law` entity in the meta_ontology wiki

## Goal

Add a new entity `induction law` to `wikis/meta_ontology`, together with all
extra entities and relations required to define it properly under the wiki's
perspective of consideration.

## Confirmed decisions

- **Meaning**: *General inductive reasoning* — the logical/philosophical principle
  of inferring general statements from particular observations (NOT specifically
  mathematical induction).
- **Depth**: *Full structure* — create the supporting extra entities and relations,
  not just a bare subclass link.

## Context / constraints (from the wiki)

- Wiki config `wikis/meta_ontology/wiki_config.yaml` specifies the perspective of
  consideration: `logical perspective of consideration.yaml`. All new items must be
  described strictly through this logical lens.
- Existing taxonomy (via `subclassOf` / `disjointUnionOf` relations):
  - `entity = meta entity ⊔ instantiable`
  - `instantiable = concrete_instantiable ⊔ abstract_instantiable`
  - `abstract_instantiable → abstract → entity`
  - `abstract_instantiable → instantiable`
  - `abstract` description: "A non-physical entity that exists independently of
    space and time, such as mathematical objects, concepts, or propositions"
- No logic/inference-related entities exist yet (no "inference rule", "premise",
  "conclusion", etc.). Closest existing hook: `methodological approach` (mentions
  "logical deduction, abductive reasoning").
- Entity file conventions (see `disposition.yaml`, `methodological approach.yaml`):
  `name`, optional `russianName`, `schema: entity_schema`, `kind: entity`,
  `definition` (compact, essential features), `description` (Markdown bullets,
  all important information under the logical perspective of consideration).
- Relation file conventions: one relation per file under
  `relations/{relation_type}/`, where `{relation_type}` is the schema name without
  the `_schema` suffix; filename pattern: `{domain} {relation_type} {range}.yaml`;
  fields: `schema`, `kind: relation`, `domain: [...]`, `range: [...]`.
- Existing practice enumerates the transitive `subclassOf` closure (e.g.
  `continuant subclassOf concrete.yaml` AND `continuant subclassOf entity.yaml`),
  so each new class gets subclassOf files for its full superclass chain.

## Extra entities required (analysis)

`induction law` is an abstract, instantiable entity (a general statement, i.e.
non-physical, like concepts and propositions), so it classifies under the
existing `abstract` branch. But no logic/inference-related categories exist yet in
`meta_ontology` — neither a "logical/inference principle" class nor the structural
concepts the law's definition and guards depend on (premise, conclusion,
evidence, generalization, the `law` category itself, and the induction principle).
The law's essential structure (particular observations → general statement,
established via an induction-type inference principle) requires supporting entities:

| # | Extra entity | Role | Placement |
|---|--------------|------|-----------|
| 1 | `inference principle` | Missing taxonomic parent for logical principles | subclassOf `abstract_instantiable` |
| 2 | `premise` | What an inference starts from (structural/inferential role) | subclassOf `abstract` |
| 3 | `conclusion` | What an inference yields | subclassOf `abstract` |
| 4 | `particular observation` | The inductive premises (evidence instances) | subclassOf `premise` AND `evidence` (dual classification) |
| 5 | `general statement` | The inductive conclusion (generalization) | subclassOf `conclusion` |
| 6 | `law` | Broadest lawlike class — a lawlike general statement expressing an invariant regularity; the taxonomic parent of all particular laws; **instantiable** — individual laws (e.g. Kepler's laws as induced) are its instances | subclassOf `general statement` AND `abstract_instantiable` (dual classification) |
| 7 | `evidence` | Information supporting a proposition (epistemic/justificatory role) | subclassOf `abstract` |
| 8 | `induction law` | A law established by induction (a product of the principle, not the principle itself); **instantiable** — each instance is linked via `hasEvidence` to its evidences and via `appliesInferencePrinciple` to the principle | subclassOf `law` (inherits the `general statement` + `abstract_instantiable` dual classification via `law`) |
| 9 | `induction principle` | The induction-type inference principle that establishes laws; range of the `conceptuallyContainedIn` relations; referenced by law instances via the `appliesInferencePrinciple` relation | subclassOf `inference principle` |

**evidence ↔ premise relationship (confirmed decision)**: the two are orthogonal
roles — a premise is a *structural* role in an inference (statement positioned as
an input), while evidence is an *epistemic* role (information that supports a
proposition). Neither is a subclass of the other: deductive premises can be axioms
or hypotheses (no evidence needed), and evidence becomes a premise only when
formulated as a statement inside an inference. They intersect at induction:
particular observations are evidence formulated as premises. Modeled as **dual
classification only** — `particular observation` is subclassOf BOTH `premise` and
`evidence`; no direct relation (no `dependsOn`, no `conceptuallyContainedIn`) is
declared between the `evidence` and `premise` classes. Multiple superclass
classification is already practiced in this wiki (e.g. `abstract_instantiable`
subclassOf `abstract` and `instantiable`).

**induction law reading (confirmed decision)**: `induction law` means a *law
established by induction* — a general statement inferred/justified through
inductive reasoning from particular observations (e.g. Kepler's laws as
historically induced from observational data). It is NOT a synonym of the
induction principle (no `sameIdentityAs` link) and NOT the Faraday-style physical
induction law (that belongs to the scientific perspective, i.e. the
`physical_universe_for_scientist` wiki). It lands on the *conclusion* side of the
induction structure as a subclass of `law` (itself a subclass of `general
statement`).

**induction law guards (confirmed decision)**: explicit guards specify when an
entity qualifies as an `induction law` instance — an entity qualifies IFF all
guards pass:

| # | Guard | Enforcement mechanism |
|---|-------|----------------------|
| 1 | **Classification guard** — must be a *lawlike general statement* (a statement, not a rule) | taxonomy: `induction law subclassOf law subclassOf general statement` |
| 2 | **Evidence guard** — must be supported by at least one evidence / particular observation | `hasEvidence` relation: at least one `{instance} hasEvidence {evidence}` relation item required (via `hasEvidence_schema`) |
| 3 | **Principle guard** — must name the inference principle applied to those evidences (an induction-type principle) | `appliesInferencePrinciple` relation: exactly one `{instance} appliesInferencePrinciple {principle}` relation item required (via `appliesInferencePrinciple_schema`) |
| 4 | **Exclusion guard** — no instance of `inference principle` may become an induction law ("not every instance of inference principle can be the induction law"; the principle is *referenced*, never instantiated as the law) | formal: `induction law disjointWith inference principle` + requirement bullets |
| 5 | **Essentiality guard** — the law MUST be based on (generalize over) at least one *essential* attribute of its underlying evidences, and only over essential attributes — never over accidental ones (the lawlike-vs-accidental generalization distinction; the wiki already has `essential attribute` / `accidental attribute` as disjoint first-class concepts) | `induction_law_schema` JSONSchema: required `generalizedEssentialAttributes` (`type: array`, `items: string`, `minItems: 1`) + MUST bullets + verification check |
| 6 | **Evidence-schema constraint** — every entity linked via `hasEvidence` MUST conform to `aspectedEntity_schema` (i.e. carry specified `essentialFeatures` the law can draw from) | `evidence.yaml` and `particular observation.yaml` use `schema: aspectedEntity_schema`; schema description text; verification check |

**induction law ↔ inference principle relations (confirmed decision)**: the
relationship is declared at three complementary layers:

| Layer | Mechanism | Meaning |
|-------|-----------|---------|
| Class level, exclusion | `disjointWith` | A principle is never a law (guard 4) |
| Class level, grounding | `dependsOn` | A law exists in this perspective only when an inference principle exists to establish it |
| Instance level | `appliesInferencePrinciple` relation | Every law instance names its applied principle via a `{instance} appliesInferencePrinciple {principle}` relation item (guard 3) |

`disjointWith` and `dependsOn` are compatible: disjointness constrains instance
sets, dependence constrains existential grounding (same pattern as
`independent continuant disjointWith dependent continuant`, where dependents
existentially depend on independents).

**`law` and `induction law` instantiability (confirmed decision)**: both `law`
and `induction law` must be instantiable — it must be possible to name individual
laws as `law` instances and to specify some evidences and describe some inference
principle about the evidences as an `induction law` instance. The
`instanceOf_schema` rule requires the range to be a subclass of `instantiable`,
so the plan introduces `law` with a dual classification: subclassOf BOTH
`general statement` and `abstract_instantiable` — same multi-superclass pattern as
`abstract_instantiable` itself and `particular observation`; no disjointness
axiom is violated since `law` is under neither `meta entity` nor
`noninstantiable`. `induction law` subclasses `law` (single direct superclass)
and thereby inherits the instantiability; no disjointness axiom is violated for
`induction law` either, since it is likewise under neither `meta entity` nor
`noninstantiable`. The instance structure is modeled via a **schema attribute
plus relations**: a dedicated `induction_law_schema` (extending
`aspectedEntity_schema`) keeps only `generalizedEssentialAttributes` in its
`essentialFeatures` JSONSchema (per AGENTS.md "attributes should be specified in
the extra entities schemas as a part of essential or accidental attributes" and
the `cat_schema` pattern in `examples_1.yaml`), while the links to evidences and
to the inference principle are expressed as **first-class relations**
(`law hasEvidence evidence` and `law appliesInferencePrinciple inference
principle`). A demonstrating example instance file is included.

## Files to create

### A. New entities (`wikis/meta_ontology/entities/`)

1. **`inference principle.yaml`** — schema `entity_schema`; definition: an abstract
   principle that governs the justified passage from premises to a conclusion
   within a logical framework; description bullets: non-physical/abstract,
   instantiable (deduction, induction, abduction as specializations), normative
   role under the logical perspective of consideration.
2. **`premise.yaml`** — schema `entity_schema`; definition: a statement or
   proposition positioned as an input from which an inference proceeds (structural
   role).
3. **`conclusion.yaml`** — schema `entity_schema`; definition: a statement or
   proposition derived from premises in accordance with an inference principle.
4. **`particular observation.yaml`** — schema `aspectedEntity_schema` (guard 6:
   evidence entities must carry specified essential/accidental features so that
   induction laws can be grounded in their essential attributes;
   `aspectedEntity_schema` extends `entity_schema`, so the `name`/`definition`/
   `description` requirements persist); definition: a premise reporting an
   individual observed instance or case that serves as evidence for inductive
   generalization.
5. **`general statement.yaml`** — schema `entity_schema`; definition: a universal or
   general proposition inferred from particular observations.
6. **`law.yaml`** — schema `entity_schema`; definition: a lawlike general statement
   expressing an invariant regularity over its underlying instances; description
   bullets: non-physical/abstract, the broadest lawlike category under the logical
   perspective of consideration — a law is a general statement that holds as a
   regularity (the lawlike-vs-accidental generalization distinction that grounds
   the `induction law` essentiality guard 5), **instantiable** — individual laws
   (e.g. Ohm's law, Kepler's laws as induced from data) are instances of `law`,
   and `induction law` is classified under it (dual classification with
   `abstract_instantiable`, balancing the lawlike-statement nature with
   instantiability of particular laws).
7. **`evidence.yaml`** — schema `aspectedEntity_schema` (guard 6: same reason as
   for `particular observation` — evidence entities must carry specified
   essential/accidental features); definition: information
   (observations, data, facts) that supports or bears on the truth of a proposition
   within an inference; description bullets: epistemic/justificatory role,
   contrasted with the structural premise role, carries specified essential and
   accidental features (per `aspectedEntity_schema`) so that induction laws can be
   grounded in the essential attributes of their evidences, central to induction
   since inductive conclusions are supported rather than entailed.
8. **`induction principle.yaml`** — schema `entity_schema`;
   definition: the inference principle by which a general statement (conclusion)
   is inferred from particular observations (premises); description bullets:
   ampliative/non-monotonic character (conclusion not guaranteed, unlike
   deduction), evidential support rather than entailment, groundedness in observed
   instances, role under the logical perspective of consideration.
9. **`induction law.yaml`** (the target) — schema `induction_law_schema` (see
   section C); definition: a general statement that has been established through
   inductive reasoning from particular observations; description bullets: a
   product of applying the induction principle (not the principle itself),
   justified by evidential support rather than logical entailment (hence fallible
   and revisable), stands or falls with the body of particular observations
   (evidence) behind it, **instantiable** — subclass of `law` (itself
   dual-classified as `general statement` + `abstract_instantiable`), so each
   instance is a specific established law linked via `hasEvidence` to its own
   evidences and via `appliesInferencePrinciple` to the
   inference principle applied to them, classic example: Kepler's laws as
   historically induced from observational data, understood strictly under the
   logical perspective of consideration (not the physical-laws sense).
   Requirement (guard) bullets:
   an induction law MUST be a lawlike general statement established through
   inductive reasoning (guard 1); it MUST be supported by at least one evidence /
   particular observation linked via a `{instance} hasEvidence {evidence}`
   relation item (guard 2); it MUST reference the induction principle
   applied to those evidences via an `{instance} appliesInferencePrinciple
   {principle}` relation item (guard 3); it MUST NOT be an inference
   principle — not every instance of
   `inference principle` can become an `induction law`; the two classes are
   disjoint (guard 4). It MUST be based on the essential attributes of its
   underlying evidences — generalizing over at least one essential attribute
   and only over essential attributes, never over accidental ones, recorded in
   `essentialFeatures.generalizedEssentialAttributes` (guard 5). Every evidence
   entity linked via the `hasEvidence` relation MUST conform to
   `aspectedEntity_schema` (carry specified essentialFeatures the law can draw
   from; guard 6).

### B. New relations

`subclassOf` (in `wikis/meta_ontology/relations/subclassOf/`), following the
existing transitive-closure practice:

- `inference principle subclassOf abstract_instantiable.yaml`
- `inference principle subclassOf abstract.yaml`
- `inference principle subclassOf instantiable.yaml`
- `inference principle subclassOf entity.yaml`
- `induction principle subclassOf inference principle.yaml`
- `induction principle subclassOf abstract_instantiable.yaml`
- `induction principle subclassOf abstract.yaml`
- `induction principle subclassOf instantiable.yaml`
- `induction principle subclassOf entity.yaml`
- `premise subclassOf abstract.yaml`
- `premise subclassOf entity.yaml`
- `conclusion subclassOf abstract.yaml`
- `conclusion subclassOf entity.yaml`
- `particular observation subclassOf premise.yaml`
- `particular observation subclassOf evidence.yaml`
- `particular observation subclassOf abstract.yaml`
- `particular observation subclassOf entity.yaml`
- `general statement subclassOf conclusion.yaml`
- `general statement subclassOf abstract.yaml`
- `general statement subclassOf entity.yaml`
- `law subclassOf general statement.yaml`
- `law subclassOf abstract_instantiable.yaml`
- `law subclassOf instantiable.yaml`
- `law subclassOf conclusion.yaml`
- `law subclassOf abstract.yaml`
- `law subclassOf entity.yaml`
- `evidence subclassOf abstract.yaml`
- `evidence subclassOf entity.yaml`
- `induction law subclassOf law.yaml`
- `induction law subclassOf general statement.yaml`
- `induction law subclassOf abstract_instantiable.yaml`
- `induction law subclassOf instantiable.yaml`
- `induction law subclassOf conclusion.yaml`
- `induction law subclassOf abstract.yaml`
- `induction law subclassOf entity.yaml`

`conceptuallyContainedIn` (new folder
`wikis/meta_ontology/relations/conceptuallyContainedIn/`; schema exists in
`extra_relations_schema.yaml`) — links the constituent concepts to the principle
whose conceptual framework contains them:

- `premise conceptuallyContainedIn induction principle.yaml`
- `conclusion conceptuallyContainedIn induction principle.yaml`

`disjointWith` (existing folder `wikis/meta_ontology/relations/disjointWith/`) —
the exclusion guard (guard 4); symmetric per `disjointWith_schema`:

- `induction law disjointWith inference principle.yaml`

`dependsOn` (new folder `wikis/meta_ontology/relations/dependsOn/`; schema exists
in `extra_relations_schema.yaml`, no relation instances yet) — the grounding
layer: a law exists in this perspective only when an inference principle exists
to establish it:

- `induction law dependsOn inference principle.yaml`

`hasEvidence` (new folder `wikis/meta_ontology/relations/hasEvidence/`; schema is
new, see Section C) — the evidence layer (guard 2): a law is supported by / has
as evidence the linked evidence entities (evidence guard 2: at least one
`hasEvidence` relation item per law instance required; evidence-schema constraint
guard 6: every linked evidence conforms to `aspectedEntity_schema`):

- `law hasEvidence evidence.yaml`

`appliesInferencePrinciple` (new folder
`wikis/meta_ontology/relations/appliesInferencePrinciple/`; schema is new, see
Section C) — the instance-level principle link (guard 3): an induction law
applies the named inference principle to its evidences:

- `law appliesInferencePrinciple inference principle.yaml`

### C. Schema modification (`wikis/meta_ontology/schemas/extra_entities_schema.yaml`
and `wikis/meta_ontology/schemas/extra_relations_schema.yaml`)

Append/modify schemas (per AGENTS.md: entity attributes are specified in the
extra entity schemas as essential/accidental attributes; follows the `cat_schema`
pattern from `examples_1.yaml`):

- **`induction_law_schema`** — extends `aspectedEntity_schema`;
  `extraItemSchemaRules`: `hasAttribute essentialFeatures` with JSONSchema:
  - `type: object`, `required: [generalizedEssentialAttributes]`
  - `generalizedEssentialAttributes`: `type: array`, `items: type: string`,
    `minItems: 1` — names of the essential attributes of the underlying evidences
    over which the law generalizes (essentiality guard 5: non-empty, and every
    named attribute MUST be an essential — never accidental — attribute of the
    evidences)
  - the schema description states all six guards in natural language, including
    the exclusion guard (not every instance of `inference principle` can become
    an `induction law` — the classes are disjoint) and the essentiality basis
    (the law is always based on essential attributes of its underlying evidences
    only); the evidence guard (2) and principle guard (3) are enforced via the
    `hasEvidence` / `appliesInferencePrinciple` relations
- **`hasEvidence_schema`** — new relation schema appended to
  `extra_relations_schema.yaml`; `extends: relation_schema`.
  Description: this relation describes a relationship where the domain entity (a
  `law`) is supported by / has as evidence the range entity (an `evidence` /
  `particular observation`). It enforces the evidence guard
  (guard 2): every law instance must have at least one `hasEvidence` link, and
  every linked evidence must conform to `aspectedEntity_schema` (guard 6).
- **`appliesInferencePrinciple_schema`** — new relation schema appended to
  `extra_relations_schema.yaml`; `extends: relation_schema`.
  Description: this relation describes a relationship where the domain entity (a
  `law` / `induction law`) applies the range entity (an `inference principle`)
  to its evidences. It enforces the principle guard
  (guard 3): every `induction law` instance must name the inference principle
  applied to its evidences via exactly one `appliesInferencePrinciple` link.

### D. New example (`wikis/meta_ontology/examples/`)

- **`examples_induction_law.yaml`** — demonstrates the instantiability and guards
  2/3/5/6: evidence instance items (`schema: aspectedEntity_schema`, `kind: entity`)
  with concrete `essentialFeatures` (and, per `examples_1.yaml` practice,
  `{evidence instance} instanceOf particular observation` relation items), then a
  sample `induction law` instance using `induction_law_schema`
  (`essentialFeatures`: only `generalizedEssentialAttributes` — names drawn from
  those evidences' `essentialFeatures`, demonstrating the essentiality basis),
  plus the relation items:
  - `{law instance} hasEvidence {evidence instance}` relation items
    (`hasEvidence_schema`) linking the instance to its supporting evidences
    (guard 2, and evidence-schema constraint guard 6)
  - `{law instance} appliesInferencePrinciple induction principle` relation item
    (`appliesInferencePrinciple_schema`) naming the applied principle
    (guard 3)
  - `{instance} instanceOf induction law` relation item (`instanceOf_schema`).

## Resulting taxonomy fragment

```
entity
└── instantiable
    └── abstract_instantiable ──→ abstract
        ├── inference principle
        │   └── induction principle
        └── law ─────────────┐
            └── induction law

abstract
├── evidence ──────────────┐
├── premise                │ (dual classification)
│   └── particular observation ←── subclassOf both premise AND evidence
└── conclusion
    └── general statement
        └── law ←── ALSO subclassOf abstract_instantiable
            (dual classification: lawlike-statement nature + instantiability)
            └── induction law ←── inherits both classifications via law
```

Relation layer:

```
law hasEvidence evidence                      (guard 2, via hasEvidence_schema)
law appliesInferencePrinciple inference principle   (guard 3, via
appliesInferencePrinciple_schema)
induction law disjointWith inference principle (guard 4, via disjointWith_schema)
induction law dependsOn inference principle    (grounding, via dependsOn_schema)
premise conceptuallyContainedIn induction principle
conclusion conceptuallyContainedIn induction principle
```

## Totals

- 9 new entities: `inference principle`, `premise`, `conclusion`,
  `particular observation`, `general statement`, `law`, `evidence`,
  `induction principle`, `induction law` (two of them — `evidence` and
  `particular observation` — use `aspectedEntity_schema`; `law` uses
  `entity_schema`, as do the rest, except `induction law` which uses the new
  `induction_law_schema`)
- 41 new relation files: 35 `subclassOf` + 2 `conceptuallyContainedIn`
  + 1 `disjointWith` + 1 `dependsOn` + 1 `hasEvidence`
  + 1 `appliesInferencePrinciple`
- 2 schema files modified: `schemas/extra_entities_schema.yaml`
  (`induction_law_schema` appended) and `schemas/extra_relations_schema.yaml`
  (`hasEvidence_schema`, `appliesInferencePrinciple_schema` appended)
- 1 example file added: `examples/examples_induction_law.yaml`

## Verification

- Every new entity has `name`, `schema` (`entity_schema`, `aspectedEntity_schema`
  for `evidence` / `particular observation`, or `induction_law_schema` for
  `induction law`), `kind: entity`, `definition`, `description` (per
  `entity_schema` rules in `primary_schema.yaml`).
- Every relation file's `schema` matches an existing schema name
  (`subclassOf_schema`, `conceptuallyContainedIn_schema`, `disjointWith_schema`,
  `dependsOn_schema`, `hasEvidence_schema`, `appliesInferencePrinciple_schema`)
  and sits in the folder named after that schema minus the `_schema` suffix.
- All `domain`/`range` names exactly match entity `name`s.
- `law` / `induction law` instantiability: both are subclasses of `instantiable`
  (`law` via `abstract_instantiable`; `induction law` via `law` →
  `abstract_instantiable`), satisfying the `instanceOf_schema` range rule; the
  example instance validates against `induction_law_schema`'s `essentialFeatures`
  JSONSchema (`generalizedEssentialAttributes` — required, non-empty), and its
  `hasEvidence` / `appliesInferencePrinciple` relation items validate against the
  new relation schemas.
- New relation schemas: `hasEvidence_schema` (`domain: [law]`,
  `range: [evidence]`) and `appliesInferencePrinciple_schema` (`domain: [law]`,
  `range: [inference principle]`) are defined in `extra_relations_schema.yaml`
  and their relation files (`law hasEvidence evidence.yaml`,
  `law appliesInferencePrinciple inference principle.yaml`) sit in the matching
  folders.
- Guards: the example instance passes all six guards (lawlike-general-statement
  classification via `induction law subclassOf law subclassOf general statement`,
  at least one `{instance} hasEvidence {evidence}` relation item,
  an `{instance} appliesInferencePrinciple {principle}` relation item naming an
  induction-type principle, not an `inference principle` instance,
  `generalizedEssentialAttributes` non-empty and drawn from the evidences'
  essential — not accidental — features, every linked evidence conforming to
  `aspectedEntity_schema` with specified `essentialFeatures`); the declared
  `induction law disjointWith inference principle` is respected — no entity is
  classified under both classes (guard 4 is structurally enforced as well:
  `inference principle` is not subclass of `law`, so no principle is a law).
- No disjointness axiom is violated by the dual classifications
  (`particular observation`, `law` — and `induction law`, which inherits its
  dual classification via `law`).
- No `wiki_config.yaml` or `AGENTS.md` changes needed (no structural/workflow
  changes).
