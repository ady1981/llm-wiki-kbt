# 面向 LLM 智能体的、基于 Schema 的 Wiki 知识库

English: [README.md](README.md) · Русский: [README.ru.md](README.ru.md)

面向 LLM 智能体的 LLM Wiki 知识库：
- 具备可扩展的数据 schema，可表示任意深度的信息，包括深层的“理解”
- 比 .md + front matter 更严格，同时保持灵活性，且不丧失对数据 schema 的“控制”
- 比 OWL 更轻量，并可开发类似的工具。还可以开发严格的演绎推理工具；在错误代价高昂的领域，严格的演绎推理对于需要严格证明的决策不可或缺
- 适合由 LLM 智能体进行自主管理
- 可用作 LLM 智能体的记忆
- 存放在 git 中。

这种做法遵循 LLM Wiki 模式的精神，但有多处不同：每个页面都是一个有类型的 YAML 条目——实体或关系——并且遵循 schema、共用的基础本体以及使用者的考察视角。概念通过本质属性来定义，因此智能体按明确的规则扩充知识，程序也可以检查其中是否存在矛盾。

**关键词：** LLM Wiki、知识库、本体、元本体、知识图谱、知识表示、Schema、LLM 智能体、智能体记忆、本质属性、分类体系、自洽性、RAG 替代方案

## 这是什么

以普通 YAML 文件的形式存放在 git 中的知识库（“Wiki”），其写法便于 LLM 编程智能体阅读和维护。

本项目遵循 [LLM Wiki 模式](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)的精神：智能体先根据原始资料把 Wiki 构建一次，此后持续更新，这样遇到新问题时就不必重新回到原始文档里查找。这里的页面是有类型的，条目只有两种：

- **实体**（`entity`）——带有定义、**属性**，必要时还带有补充描述的概念（用于该实体在当前阶段尚无法用一组本质属性来表示的情况）；
- 实体之间的**关系**（`relation`），每个关系一个文件：`subclassOf`、`partOf`、`instanceOf`、`disjointWith` 等。

每个条目都遵循在 Wiki 设置中定义的 schema。所有 Wiki 共用一个小型基础本体 `wikis/meta_ontology`，其中规定了通用词汇：实体、类与实例、本质属性与偶有属性、抽象、具体等。此外，每个 Wiki 都声明自己的*考察视角*（`perspective of consideration`），即描述对象时所依据的目的、考察规则、范围和观点。系统管理员和物理学家对同一事物的描述并不相同，而每个 Wiki 都会明确说明它采用的是谁的视角。

## 要解决的问题

LLM 回答某个领域的问题时，依据的是它当时检索到的文本，而且每次都要把答案重新推导一遍。知识无法积累；同一个术语在这次回答里是一个意思，在下次回答里又是另一个意思；两个页面互相矛盾也无人察觉，因为用自然语言写成的文字无法由程序校验。

llm-wiki-kbt 的做法是按照 Wiki 使用者看待信息的方式（使用者的考察视角需事先指定），把文本信息拆解为彼此一致的实体和关系。知识系统的一致性由算法来校验。这样的知识系统为获取新知识开辟了途径——演绎地（在接入演绎推理引擎时，可以做到算法上精确）——也为发现新知识开辟了途径——归纳地。
这种做法在错误代价极高、每项决策都需要严格证明的领域尤为重要。

当前的工作目标，是用**本质属性**来描述每一个实体。本质属性是指那些使该实体成为其自身的性质。一个领域一旦这样描述完毕，实体就可以由这些属性的取值来确定，而关于该领域的逻辑问题——X 是不是 Y 的一种？某个东西能否既是 X 又是 Y？如果 Z 成立，会推出什么？——就可以交给算法来回答。LLM 负责阅读资料并提出条目，但不再是判断这些条目正确与否的唯一裁决者。

终极目标——任何文本都有一个以 llm-wiki-kbt 实体表示的*等价*表示：文本作者所指的，恰好就是这些实体所描述的内容（不多不少，不考虑排版与呈现形式上的差异）。

另需说明：
- 依照 LLM Wiki 模式，llm-wiki-kbt 提供了现成的 ingest pipeline，用于从非结构化数据源自动创建实体（会考虑使用者的考察视角和现成的顶层类实体）
- llm-wiki-kbt 提供了现成的通用顶层实体，用于表示和发展知识：
  * 用于进一步细化和拓展知识领域（依托顶层类实体），既包括知识模型，也包括知识的“内容”
  * 作为 LLM 进一步细化领域实体的示例
- 演绎推理的严格性预设了两个“层级”：
  1. 通过 LLM 查询处理进行推理（不保证精确/严格）
  2. 通过演绎推理语言进行推理（保证精确/严格）
- llm-wiki-kbt 提供了用于呈现实体图的基础可视化。

## 成功标准

1. **定义精确**。每个实体的本质属性都已填写，且任何两个实体的取值都不完全相同。
2. **自洽**。Wiki 不违反自己的规则：关系指向的实体都存在；互不相交的类没有共同的子类或实例；`subclassOf` 中没有环；必需的属性齐全。每次改动都由程序检查这些规则。
3. **智能体能够独立扩展**。只拿到 `AGENTS.md` 和各个 schema 的编程智能体，能够添加一个实体或一个新的 Wiki，并且结果无需人工修补即可通过同样的检查。
4. **答案可追溯、可复现**。答案会列出它所依据的实体文件和关系文件；另一个模型读取同样的文件，会得到同样的答案。
5. **未决的疑虑逐一了结**。每一条疑虑（`concern`），要么升级为需要修复的问题，要么被标记为“不构成问题”。

## 可能的应用

- **在错误代价高昂的领域中表示信息**（用于需要严格证明的决策）。
- **编程智能体的领域记忆**——关于某个产品或某套基础设施技术栈（Kubernetes、PostgreSQL、OpenSearch）的 Wiki，智能体在动手之前先读它，做完之后再更新它。
- **团队与其智能体共用的术语表**：每个术语只有一个定义，并注明所取的观点，还有一张可供新成员浏览的关系图。
- **校验生成的文本**——把模型回答中的论断与 Wiki 中的关系相对照，标出其中与之矛盾的部分。
- **结构化的研究笔记**——假说、观察和定律，并记录哪一条观察支持哪一条论断。

## 仓库内容

| 路径 | 内容 |
|---|---|
| `AGENTS.md` | 给智能体的规则：目录结构、命名、schema 规则——请从这里读起 |
| `wikis/meta_ontology/` | 共用的基础本体：schema、实体、关系、示例 |
| `wikis/meta_ontology_self_consistency/` | 逐个分析的示例、相关讨论以及由此提出的疑虑 |
| `wikis/meta_ontology_russian_translation/` | 基础本体各实体的俄语名称 |
| `etc/wiki-template/` | 新建 Wiki 的模板 |
| `demo/browser/` | 交互式关系图的实时浏览器演示（从仓库根目录启动服务） |

各领域的 Wiki（Kubernetes、PostgreSQL、OpenSearch、LLM 提示词模式等）位于 `knowledge` 分支。

基础本体的交互式关系图见 `wikis/meta_ontology/generated/overview-viz/index.html`。重新生成的方法：

```bash
node wikis/meta_ontology/generated/overview-viz/generate-graph.mjs
```

`demo/browser/` 中有一个实时浏览器演示，它从 `demo/browser/corpus-manifest.json` 加载并绘制关系图。由于 `app.mjs` 从 `lib/` 导入引擎，必须从仓库根目录启动服务：

```bash
npm run demo:serve
```

然后打开 <http://localhost:3000/demo/browser/>（根 URL 下没有 `index.html`）。语料变更后，用 `npm run demo:manifest` 重新生成清单。

对于启用 WebMCP 的演示（页面内工具以及供 OpenCode 使用的 Streamable HTTP MCP endpoint），请在 Node 24 下启动内置服务器：

```bash
nvm use 24
npm run demo:manifest
npm run demo:webmcp
```

打开 <http://127.0.0.1:9334/demo/browser/>；MCP endpoint 为 <http://127.0.0.1:9334/mcp>。该服务器同时提供演示页面和 `lib/` 模块，因此不需要单独的静态服务器。要连接 OpenCode，请将 remote MCP 服务器指向该 endpoint：

```jsonc
{
  "mcp": {
    "servers": {
      "webmcp-demo": { "type": "remote", "url": "http://127.0.0.1:9334/mcp" }
    }
  }
}
```

## LLM Wiki 模式（Karpathy）与 llm-wiki-kbt 的差异

本仓库在其三层架构中实现了 [LLM Wiki 模式](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)（Karpathy，2026 年 4 月）：

- **原始资料** —— `wikis/{wiki}/raw/documents/`：由人工维护的不可变层，对智能体只读（绝不编辑、重命名或删除）；非文本文件会被转换为等价的 `.md`，存放在 `wikis/{wiki}/raw/converted/`，并以转换结果进行 ingest；
- **Wiki 层** —— 由智能体负责的层：以有类型的 YAML 条目写成的实体、关系和 schema；
- **schema 层** —— 根目录的 `AGENTS.md`：让智能体成为有纪律的 Wiki 维护者的约定与工作流程。

各项操作同样遵循该模式：**ingest**（放入 `raw/documents/` 的文件通过 `log.md` 发现——`ingest '<wiki>'` 会逐个 ingest 没有被任何保留日志记录引用的文件；非文本文件先转换再 ingest，每个文件生成一条 `log.md` 记录）、**lint**（每次 ingest 后以及按用户请求定期运行 `etc/wiki-ctl.mjs lint '<wiki>'`），以及按时间顺序只追加的 `log.md`。

不同之处：

- 页面是有类型的 YAML 条目（实体和关系），依据 schema、共用基础本体 `wikis/meta_ontology` 以及该 Wiki 的考察视角进行校验，而不是自由形式的 markdown 页面；
- 实体由其本质属性的取值来确定，且属性取值是幂等的（禁止覆盖），因此智能体绝不重写已有论断——只能新增或扩展；
- 矛盾与缺漏由程序（`etc/probes/`）依据 `AGENTS.md` 中陈述的规则检查，而不是在 lint 时由 LLM 判断；
- 日志是有界的：只保留最近 150 条记录，因此发现窗口是有限的，人工维护者据此保持 `raw/documents/` 一致；
- 没有 `index.md`：导航由语料本身计算得出（`etc/entity-ctl.mjs`、`etc/wiki-ctl.mjs get_perspective`、各 probe），而不是维护一个目录页面；
- 查询不是智能体的操作：Wiki 通过只读的检查 CLI（`etc/entity-ctl.mjs`、`etc/relation-ctl.mjs`）来阅读。

## 现状

处于早期阶段：基础本体的版本为 0.4.0。

已经可用（智能体操作）：
- **ingest** —— 智能体按照 `AGENTS.md` 中的 ingest 指令，把 `wikis/{wiki}/raw/documents/` 中的新文档转化为 Wiki 的实体和关系；每次运行都会向 `wikis/{wiki}/log.md` 追加一条记录。
- **lint** —— 智能体用 `etc/probes/` 中的 probe 检查语料（`etc/wiki-ctl.mjs lint '<wiki>'`）。probe 覆盖结构与部分 schema 规则；不覆盖完整的 JSON Schema 和领域公理，目前也没有 CI gate。

计划中：
- 演绎推理内核；目前只支持由 `etc/probes/probe-sat.mjs` 检查的一元片段。

## 许可证

[PolyForm Noncommercial 1.0.0](LICENSE)。非商业及个人使用免费；商业使用需要单独的许可证 — 参见 [COMMERCIAL.md](COMMERCIAL.md)。
