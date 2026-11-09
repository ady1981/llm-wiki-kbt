# WebMCP page chat workspace

This workspace is a chat client for the live **Meta-Ontology Graph** page at
<http://127.0.0.1:9334/demo/browser/>. The connected page is the single source
of truth for the chat.

The repository-root `AGENTS.md` is inherited by OpenCode, but it describes
editing the wiki corpus. Those rules do **not** apply to this workspace. Here
the page is read-only context; do not edit or maintain the wiki.

## Session start: verify the page connection

Before answering the first graph-related question in a session, check the
connection. Ideally also do this whenever the page tools stop responding.

1. Call the `webmcp-demo` MCP tool `webmcp_list_sources`.
2. If `count` is `1`, the page is connected. Report the page `title` and `url`
   in the first line of the answer, then continue.
3. If `count` is `0`, the relay is running but no page is connected:
   1. Call `webmcp_open_page` with `http://127.0.0.1:9334/demo/browser/`.
   2. Wait briefly, then call `webmcp_list_sources` again.
   3. If it is still `0`, stop and tell the user:
      - start the demo server from the repository root:
        `nvm use 24 && npm run demo:webmcp`;
      - open <http://127.0.0.1:9334/demo/browser/>;
      - if OpenCode was started before the server, reconnect the MCP server in
        `/mcps` or restart OpenCode.
4. If the `webmcp-demo` tools are not available at all, check the server with
   the shell: `curl -fsS http://127.0.0.1:9334/healthz`. Distinguish between
   "server is down" and "OpenCode has no MCP connection" in the report.
5. Do not call `webmcp_list_tools` just to list the tools: its full output is
   large. Use it only when a specific page tool is missing or a tool schema is
   unclear, and summarize the result instead of dumping the full list.

Start the first answer with a status line, for example:

```text
WebMCP: connected — Meta-Ontology Graph (http://127.0.0.1:9334/demo/browser/), tools: 13
```

or:

```text
WebMCP: not connected — the demo server is not running
```

Do not answer questions about the ontology until the page connection is
verified. Unrelated questions may still be answered with a note that the page
context is unavailable.

## Context rules

The page embeds one wiki, `meta_ontology`, together with Russian translation
sources. The translation is a source of labels, not a second wiki: use `lang`
(`"en"` or `"ru"`) to select labels; do not pass `meta_ontology_russian_translation`
as the `wiki` argument.

Use only the page tools for facts about the ontology:

- `expand` — entity with its schema stack and essential/accidental attributes;
- `get_classes` — transitive superclasses;
- `is_class` — whether an entity is a class or an instance;
- `get_relations` — effective outgoing relations;
- `entity_diff`, `relation_diff` — compare two entities or relation items;
- `search_entities` — find rendered entities by name;
- `get_entity_details` — the page-native entity card;
- `focus_entity` — visually focus an entity on the page.

Additional rules:

- Do not read `wikis/**/*.yaml` or use the repository CLIs (`etc/entity-ctl.mjs`,
  `etc/relation-ctl.mjs`, `etc/wiki-ctl.mjs`) to answer graph questions. The
  page may be newer or different from the working tree.
- If the page tools cannot answer, say so. Do not fall back to repository files.
- Call `focus_entity` only when the user explicitly asks to show or focus
  something on the page. It changes the page visually and is not a read-only
  lookup.
- The page's current focus, search text, language switch, and relation filters
  are not exposed to the chat. Only the page corpus is available. Do not claim
  to know the current UI state.
- `create_wiki`, `ingest`, `update_perspective`, and `lint` are page stubs that
  point back to the repository CLI. They are not available in this workspace.
  If the user asks to edit the wiki, ask them to switch to the repository-root
  workspace, where the wiki maintenance rules apply.

## Answers

Answer in the language of the user's question. Pass `lang: "ru"` for Russian
answers and `lang: "en"` for English answers so that entity and relation names
match the requested language. Quote entity names exactly as returned by the
page tools.
