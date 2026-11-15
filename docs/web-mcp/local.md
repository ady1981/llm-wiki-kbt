# Локальный WebMCP для `demo/browser`

Статус: описание текущей реализации в рабочем дереве (обновлено 2026-11-15).

`demo/browser` — браузерное демо графа мета-онтологии. В текущей реализации оно
одновременно является источником WebMCP-инструментов: страница регистрирует
инструменты на `document.modelContext`, а локальный сервер `demo/browser/server.mjs`
проксирует их MCP-клиенту (OpenCode) через Streamable HTTP.

Важно: **онтологические данные находятся в браузерной вкладке**, а не на сервере.
Сервер не читает `wikis/` при вызове инструмента; он только отдаёт статику,
держит WebSocket-relay и транслирует MCP-вызовы в открытую страницу. Поэтому
MCP-инструменты доступны только пока страница открыта и подключена к relay.

## 1. Архитектура

```text
MCP-клиент (OpenCode и т. п.)
   │  Streamable HTTP, JSON-RPC
   │  http://127.0.0.1:9334/mcp
   ▼
demo/browser/server.mjs
   ├── статика /demo/browser/ и /lib/
   ├── GET /healthz
   ├── карта MCP-сессий (Mcp-Session-Id)
   └── LocalRelayMcpServer на каждую сессию
          │
          │  общий RelayBridgeServer
          │  ws://127.0.0.1:9333
          ▼
браузерная вкладка demo/browser/index.html
   ├── @mcp-b/global → document.modelContext
   ├── 13 инструментов, зарегистрированных registerOverviewWebMcp()
   └── relay embed (iframe) → WebSocket → RelayBridgeServer
```

Страница не является MCP-сервером сама по себе: MCP-клиент подключается к
`server.mjs`, а тот проксирует вызовы в браузер. Один и тот же bridge обслуживает
все MCP-сессии, поэтому переподключение OpenCode не требует перезагрузки вкладки.

## 2. Компоненты

| Путь | Роль |
|---|---|
| `demo/browser/index.html` | HTML-оболочка: polyfill `@mcp-b/global` 5.1.0, `vis-network` 10.1.2, import map для `yaml` 2.9.1 |
| `demo/browser/app.mjs` | загружает `corpus-manifest.json`, строит граф, инициализирует страницу, регистрирует WebMCP-инструменты и добавляет relay embed |
| `demo/browser/build-manifest.mjs` | собирает `corpus-manifest.json`: конфигурацию графа, снимок корпуса и YAML-файлы |
| `demo/browser/corpus-manifest.json` | сгенерированный снимок данных для страницы (около 1,3 МБ); вручную не редактируется |
| `demo/browser/server.mjs` | локальный HTTP-сервер, WebSocket relay и Streamable HTTP MCP endpoint |
| `lib/wiki-web-page.mjs` | рантайм страницы (`initOverviewPage`) и регистрация инструментов (`registerOverviewWebMcp`) |
| `lib/wiki-web.mjs` | построение графа и загрузка корпуса для страницы |
| `lib/wiki-corpus-core.mjs` | алгоритмы `expand`, `get_classes`, `is_class`, `get_relations`, diff-операции |
| `etc/web-mcp-agent/` | готовый OpenCode-workspace для чата с подключённой страницей |
| `test/demo-webmcp.test.mjs` | проверка манифеста, состава инструментов и их выполнения на корпусе |
| `test/demo-server.test.mjs` | smoke-тест HTTP MCP endpoint на отдельных портах |

`lib/wiki-web-page.mjs` — общий слой: та же регистрация WebMCP используется
сгенерированными overview-страницами, если в их конфигурации есть встроенный
корпус. `demo/browser` — один из хостов этого слоя.

## 3. Запуск

Требуется Node.js 24 (в репозитории закреплён `.nvmrc` — `24.21.0`; в
`package.json` указано `"node": ">=24"`).

```bash
nvm use 24
npm install

# после первого клонирования или изменений корпуса:
npm run demo:manifest

# запуск страницы + relay + MCP endpoint:
npm run demo:webmcp
```

Адреса по умолчанию:

```text
Страница:     http://127.0.0.1:9334/demo/browser/
MCP endpoint: http://127.0.0.1:9334/mcp
Relay:        ws://127.0.0.1:9333
Health check: http://127.0.0.1:9334/healthz
```

`npm run demo:serve` — это только статический сервер без WebMCP и без relay; для
работы инструментов нужен именно `npm run demo:webmcp`.

### Подключение OpenCode

Минимальная конфигурация remote MCP-сервера:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "webmcp-demo": {
        "type": "remote",
        "url": "http://127.0.0.1:9334/mcp"
      }
    }
  }
}
```

`opencode.json` в корне репозитория не коммитится (он в `.gitignore`), поэтому
конфигурацию нужно создать локально. Готовый workspace с такой конфигурацией и
правилами для агента находится в `etc/web-mcp-agent/`:

```bash
opencode etc/web-mcp-agent
```

Если OpenCode был запущен до старта сервера, MCP-сервер нужно переподключить
через `/mcps` или перезапустить OpenCode.

## 4. Жизненный цикл

1. `npm run demo:manifest` собирает `corpus-manifest.json`.
2. `npm run demo:webmcp` поднимает HTTP-сервер на `9334`. WebSocket-relay на
   `WEBMCP_RELAY_PORT` (по умолчанию `9333`) ещё не слушает: его запускает
   первая MCP-сессия (см. шаг 4).
3. При открытии страницы `index.html` загружает polyfill, а `app.mjs`:
   - получает `corpus-manifest.json`;
   - собирает граф через `buildOverviewGraphData()`;
   - заменяет содержимое `head` и `body` сгенерированной разметкой;
   - вызывает `initOverviewPage()` и получает `pageApi`;
   - регистрирует 13 инструментов через `registerOverviewWebMcp()`;
   - только после замены `body` добавляет relay embed (иначе iframe был бы удалён);
   - если `document.modelContext`/`navigator.modelContext` недоступен,
     инструменты не регистрируются и relay embed не добавляется.
4. Первый `POST /mcp` без заголовка `Mcp-Session-Id` (обычно `initialize`)
   создаёт MCP-сессию, запускает `RelayBridgeServer` и подключает к нему
   `LocalRelayMcpServer`. После этого страница устанавливает WebSocket-соединение
   с relay: embed перебирает порты `9333`–`9348` на loopback и повторяет попытки,
   если relay ещё не поднялся.
5. Relay получает от страницы список инструментов и публикует их в MCP-сессии.
6. Вызов инструмента идёт по цепочке:

   ```text
   MCP-клиент → /mcp → LocalRelayMcpServer → RelayBridgeServer
              → WebSocket → iframe relay → document.modelContext
              → execute() инструмента на странице
   ```

7. При перезагрузке страницы relay получает новый `hello` и новый список
   инструментов; MCP-сессия при этом может оставаться прежней.
8. При переподключении MCP-клиента создаётся новая MCP-сессия с тем же общим
   bridge; вкладку перезагружать не нужно.

Следствие шага 2–4: открытая страница сама по себе ещё не делает инструменты
доступными по `/mcp`. Нужен хотя бы один MCP-клиент, инициализировавший сессию
(например, запущенный OpenCode). Если страница открыта раньше, embed
переподключится, когда relay появится.

## 5. HTTP-сервер

`demo/browser/server.mjs` слушает `WEBMCP_HOST:WEBMCP_HTTP_PORT` (по умолчанию
`127.0.0.1:9334`).

### Маршруты

| Метод и путь | Назначение | Аутентификация |
|---|---|---|
| `GET /` | редирект `302` на `/demo/browser/` | нет |
| `GET/HEAD /demo/browser/...` | файлы демо; `/demo/browser/` отдаёт `index.html` | нет |
| `GET/HEAD /lib/...` | модули `lib/`, которые импортирует страница | нет |
| `GET /healthz` | диагностика в JSON | нет |
| `POST /mcp` | JSON-RPC; без `Mcp-Session-Id` создаёт новую сессию | опционально |
| `GET /mcp` | запросы существующей Streamable HTTP сессии | опционально |

Статика отдаётся только из `demo/browser/` и `lib/`; выход за пределы этих
каталогов блокируется. Для статики выставляется `cache-control: no-store`.

### Переменные окружения

| Переменная | По умолчанию | Значение |
|---|---|---|
| `WEBMCP_HOST` | `127.0.0.1` | адрес привязки HTTP-сервера и relay |
| `WEBMCP_HTTP_PORT` | `9334` | порт страницы и MCP endpoint |
| `WEBMCP_RELAY_PORT` | `9333` | порт WebSocket relay; embed ищет relay в диапазоне `9333`–`9348` |
| `WEBMCP_TOKEN` | пусто | если задан, `/mcp` требует `Authorization: Bearer <token>` или `X-API-Key: <token>` |
| `WEBMCP_DEBUG` | не задана | включает логирование изменений состояния relay |

Токен защищает только `/mcp`; `/healthz` и статика остаются открытыми.

### `/healthz`

Пример до подключения страницы и до первой MCP-сессии:

```json
{
  "ok": true,
  "relayPort": 9333,
  "relayMode": "server",
  "sources": [],
  "tools": [],
  "mcpSessions": 0
}
```

Поля:

- `relayPort` — порт relay;
- `relayMode` — `server` или `client` (если bridge подключился к уже
  существующему совместимому relay на этом порту);
- `sources` — подключённые вкладки с метаданными (`sourceId`, `tabId`, `url`,
  `title`, `origin`, `toolCount`, `connectedAt`, `lastSeenAt`);
- `tools` — имена страничных инструментов, известных relay (без трёх
  management-инструментов);
- `mcpSessions` — количество активных MCP-сессий.

`sources` и `tools` читаются из локального registry bridge: в режиме `server`
они показывают подключённые вкладки и их инструменты, а в режиме `client`
локальный registry пуст — фактический список источников в этом режиме доступен
через MCP-инструмент `webmcp_list_sources`.

После подключения страницы в `sources` появляется одна вкладка с `toolCount: 13`,
а в `tools` — 13 имён страничных инструментов.

### MCP-транспорт

- Используется `WebStandardStreamableHTTPServerTransport` с
  `enableJsonResponse: true`: ответы на POST приходят в JSON.
- На каждый `initialize` создаётся отдельная MCP-сессия и отдельный
  `LocalRelayMcpServer`, но все они используют один `RelayBridgeServer`.
- Идентификатор сессии передаётся в заголовке `Mcp-Session-Id`. Неизвестный
  идентификатор возвращает `404` с текстом `unknown MCP session; initialize again`.
- `GET /mcp` без сессии возвращает `400`.
- При завершении процесса по `SIGINT`/`SIGTERM` сервер закрывает HTTP-сервер,
  MCP-транспорты и relay.
- `initialize` возвращает `serverInfo.name = "webmcp-local-relay"` и
  `serverVersion = "0.1.0"`.

Пример проверки MCP endpoint:

```bash
curl -sS -D - -X POST http://127.0.0.1:9334/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "capabilities": {},
      "clientInfo": { "name": "curl", "version": "1.0.0" }
    }
  }'
```

В ответе будет заголовок `Mcp-Session-Id`; его нужно передавать в последующих
запросах `tools/list` и `tools/call`.

## 6. Инструменты

До подключения страницы MCP-клиент видит только три management-инструмента
relay. После подключения вкладки появляются 13 страничных инструментов, итого 16.
Инструменты появляются и исчезают динамически при открытии, перезагрузке и
закрытии вкладки.

### 6.1. Инструменты корпуса (6)

Все они работают на снимке корпуса внутри страницы и повторяют вывод
репозиторных CLI. Необязательный параметр `wiki` задаёт вики; по умолчанию
используется вики страницы (`meta_ontology`).

| Инструмент | Вход | Результат |
|---|---|---|
| `expand` | `{ entity, wiki? }` | сущность со стеком схем, определением, описанием, раскрытыми `essentialAttributes`/`accidentalAttributes`, `meta`, `isClass` |
| `get_classes` | `{ entity, wiki? }` | отсортированный массив транзитивных суперклассов до `entity` |
| `is_class` | `{ entity, wiki? }` | `{ "isClass": true \| false }` |
| `get_relations` | `{ entity, wiki? }` | эффективные исходящие отношения: `{ типОтношения: имяСущности }` |
| `entity_diff` | `{ left, right, wiki? }` | секции `essentialAttributes`, `accidentalAttributes`, `meta`, каждая с `left`/`right`/`common` |
| `relation_diff` | `{ left, right, wiki? }` | плоские секции `left`/`right`/`common` для двух relation-элементов |

`expand`, `get_classes`, `is_class`, `get_relations`, `entity_diff` и
`relation_diff` имеют `readOnlyHint: true`.

Примеры:

```json
get_classes { "entity": "phenomenon" }
→ ["concrete", "entity"]

is_class { "entity": "phenomenon" }
→ { "isClass": true }

get_relations { "entity": "aspect" }
→ {
    "conceptuallyContainedIn": "perspective of consideration",
    "hasConceptualPart": "facet",
    "hasPart": "facet",
    "partOf": "perspective of consideration",
    "subclassOf": "abstract"
  }
```

### 6.2. Инструменты страницы (3)

| Инструмент | Вход | Результат |
|---|---|---|
| `search_entities` | `{ query, limit?, lang? }` | массив `{ name, namespace, schema }`; поиск по подстроке имени без учёта регистра |
| `get_entity_details` | `{ name, lang? }` | карточка сущности: имя, схема, namespace, счётчики, определение, описание, атрибуты, входящие/исходящие отношения |
| `focus_entity` | `{ name }` | строка `focused: <name>`; выделяет узел, подсвечивает связи и открывает вкладку Entity |

Детали:

- `search_entities.limit` — от 1 до 100, по умолчанию 25. `name` в результате —
  это идентификатор узла, его же нужно передавать в `focus_entity` и
  `get_entity_details`.
- `lang` — `"en"` или `"ru"`; по умолчанию текущий язык интерфейса страницы.
  Для поиска проверяются имя на выбранном языке и английское имя.
- `get_entity_details` возвращает отображаемое имя, а не идентификатор узла.
- `search_entities` и `get_entity_details` — read-only. `focus_entity` меняет
  визуальное состояние страницы (`readOnlyHint: false`).
- Если сущность не отрисована на странице, `get_entity_details` и
  `focus_entity` возвращают ошибку `... is not rendered on this page`.

### 6.3. Заглушки команд вики (4)

Эти инструменты зарегистрированы, но не выполняют операцию на странице. Они
возвращают строку с точной командой репозиторного CLI:

```text
not implemented yet on this page; run the repository CLI: <команда>
```

| Инструмент | Вход | Указатель |
|---|---|---|
| `create_wiki` | `{ wiki_name }` | `./etc/wiki-ctl.mjs create_wiki '<wiki_name>'` |
| `ingest` | `{ wiki_name, content_filepath? }` | `./etc/wiki-ctl.mjs ingest '<wiki_name>' ['<content_filepath>']` |
| `update_perspective` | `{ wiki_name, instruction_filepath }` | `./etc/wiki-ctl.mjs update_perspective '<wiki_name>' '<instruction_filepath>'` |
| `lint` | `{ wiki_name }` | `./etc/wiki-ctl.mjs lint '<wiki_name>'` |

Все четыре имеют `readOnlyHint: false`, потому что представляют
потенциально изменяющие операции, хотя фактически ничего не меняют.

### 6.4. Management-инструменты relay (3)

Эти инструменты предоставляет сам `@mcp-b/webmcp-local-relay`; они доступны
всегда, даже когда страница не подключена.

| Инструмент | Назначение |
|---|---|
| `webmcp_list_sources` | список подключённых вкладок: `{ count, sources }`; `sources` содержит `sourceId`, `tabId`, `url`, `title`, `origin`, `toolCount`, `connectedAt`, `lastSeenAt` |
| `webmcp_list_tools` | список страничных инструментов с описаниями, схемами и источниками; вывод большой, вызывать только при необходимости |
| `webmcp_open_page` | открыть URL в браузере по умолчанию; при `refresh: true` перезагрузить подключённую вкладку с совпадающим origin |

`webmcp_open_page` принимает только `http:` и `https:`. В режиме `client`
(когда bridge подключён к другому relay) обновление вкладки не поддерживается.

### 6.5. Имена при нескольких вкладках

Relay публикует инструменты под исходными именами, санитизируя их до
`[a-zA-Z0-9_]`. Если несколько вкладок предоставляют инструмент с одинаковым
именем, к имени добавляется короткий суффикс вкладки, например `search_ed93` и
`search_a1b2`. Без явного указания источника вызов уходит в источник, который
relay видел последним. Для локального демо с одной вкладкой имена совпадают с
именами из таблиц выше.

## 7. Данные страницы

`build-manifest.mjs` собирает:

- `config` — конфигурация графа из
  `wikis/meta_ontology/generated/overview-viz/generate-graph.mjs`
  (цвета namespace, сокращения, источники переводов, UI-тексты);
- `corpus` — снимок `buildPageCorpus(source, REPO, 'meta_ontology')`;
- `files` — содержимое YAML-файлов из:
  - `wikis/meta_ontology/entities`,
  - `wikis/meta_ontology/relations`,
  - `wikis/meta_ontology/schemas`,
  - `wikis/meta_ontology_russian_translation/entities`,
  - `wikis/meta_ontology_russian_translation/schemas`.

В текущей сборке `corpus.wikis` содержит только `meta_ontology`. Русская
трансляция используется как источник подписей (`lang: "ru"`), а не как отдельная
вики: не передавайте `meta_ontology_russian_translation` в параметр `wiki`.

Страница исполняет код `lib/` напрямую (он отдаётся сервером), но данные берёт
из `corpus-manifest.json`. Поэтому:

- изменение корпуса требует `npm run demo:manifest` и перезагрузки страницы;
- изменение `lib/*.mjs` требует только перезагрузки страницы (манифест
  пересобирать не нужно, если не менялись данные);
- страница может отвечать по снимку, который отличается от текущего рабочего
  дерева `wikis/`.

## 8. Безопасность

- По умолчанию сервер и relay слушают только loopback (`127.0.0.1`).
- `RelayBridgeServer` получает `allowedOrigins`, ограниченный origin демо-страницы:
  `http://<HOST>:<HTTP_PORT>`, `http://127.0.0.1:<HTTP_PORT>`,
  `http://localhost:<HTTP_PORT>`. Это ограничивает WebSocket-подключения
  страниц, но не является аутентификацией.
- `WEBMCP_TOKEN` включает проверку bearer-токена для `/mcp`
  (`Authorization: Bearer ...` или `X-API-Key: ...`). Клиент OpenCode нужно
  настроить на передачу этого заголовка.
- Статика и `/healthz` токеном не защищены.
- TLS и OAuth отсутствуют; сервер предназначен для локального использования.
- `webmcp_open_page` запускает браузер на машине сервера; вызывать его должен
  только доверенный MCP-клиент.
- Версии зависимостей закреплены: `@mcp-b/webmcp-local-relay@5.1.0`,
  `@modelcontextprotocol/server@2.0.0`.

## 9. Ограничения текущей реализации

1. **Relay запускается первой MCP-сессией.** До `initialize` WebSocket на
   `WEBMCP_RELAY_PORT` (по умолчанию `9333`) не слушает, поэтому `/healthz` не
   покажет источники, даже если страница уже открыта. Открытая страница
   переподключится позже.
2. **Порт relay по умолчанию — `9333`, embed ищет его в диапазоне
   `9333`–`9348`.** `app.mjs` вставляет relay embed без `data-relay-port`,
   поэтому порт вне этого диапазона (или relay на нестандартном хосте) страница
   не найдёт. Для такого порта нужно добавить `data-relay-port` в `app.mjs`
   (или оставить порт в диапазоне).
3. **Управление состоянием UI ограничено.** На странице есть только
   `currentLang`, `searchNodes`, `entityDetails`, `focusEntity`. Нет
   инструментов для чтения состояния страницы, изменения строки поиска,
   фильтров отношений, языка и сброса фокуса. План расширения
   `temp/plans/web-mcp-extension.md` не реализован.
4. **Заглушки не выполняют команды.** `create_wiki`, `ingest`,
   `update_perspective`, `lint` только возвращают указатель на CLI.
5. **Данные — снимок.** Инструменты не читают `wikis/` в реальном времени.
   После изменения корпуса нужен `npm run demo:manifest`.
6. **Нужен HTTP-origin.** Открытие `index.html` через `file://` не работает:
   страница не сможет загрузить манифест и модули.
7. **Нужен доступ к CDN.** `index.html` загружает polyfill, `vis-network` и
   `yaml` с unpkg, а relay embed — с jsdelivr. Без доступа к сети страница
   может не получить `document.modelContext` или relay.
8. **Один общий bridge на процесс.** Несколько MCP-клиентов получают отдельные
   сессии, но все вызовы идут в одни и те же подключённые вкладки; при
   нескольких вкладках действует правило суффиксов и «последнего источника».
9. **Нет аутентификации пользователей и разграничения доступа.** Это локальный
   демо-сервер, а не многопользовательский сервис.
10. **Размер манифеста.** `corpus-manifest.json` — около 1,3 МБ; он
    загружается страницей целиком.

## 10. Проверка

### 10.1. Health check

```bash
curl -sS http://127.0.0.1:9334/healthz
```

Ожидаемо: `ok: true`. Если `sources` пуст, сервер работает, но страница не
подключена (или MCP-сессия ещё не инициализирована).

### 10.2. Инструменты на странице

Откройте <http://127.0.0.1:9334/demo/browser/> и выполните в консоли:

```js
(await document.modelContext.getTools()).map((tool) => tool.name)
```

Ожидается 13 имён:

```text
expand, get_classes, is_class, get_relations, entity_diff, relation_diff,
search_entities, get_entity_details, focus_entity,
create_wiki, ingest, update_perspective, lint
```

Проверка relay-iframe:

```js
!!document.querySelector('[data-webmcp-relay]')
```

### 10.3. Инструменты через MCP

После `initialize` и `tools/list`:

- без подключённой страницы — 3 management-инструмента;
- с подключённой страницей — 16 инструментов (13 страничных + 3 management).

### 10.4. Автотесты

```bash
node --test test/demo-webmcp.test.mjs
node --test test/demo-server.test.mjs
```

`demo-webmcp` проверяет наличие корпуса в манифесте, регистрацию 13 инструментов
и совпадение результатов корпусных инструментов с `etc/entity-ctl.mjs` и
`etc/relation-ctl.mjs`. `demo-server` поднимает сервер на портах `19334`/`19333`
и проверяет `initialize` и `tools/list`.

### 10.5. Проверка через OpenCode

В сессии с подключённым `webmcp-demo`:

```js
tools["webmcp-demo"].webmcp_list_sources()
tools["webmcp-demo"].search_entities({ query: "aspect" })
tools["webmcp-demo"].focus_entity({ name: "law" })
```

После `focus_entity` страница должна переключиться на вкладку Entity и
подсветить узел; инструмент возвращает `focused: law`.

## 11. Диагностика

| Симптом | Что проверить |
|---|---|
| Страница пишет «Build the manifest first» или «corpus-manifest.json has no corpus» | Выполните `npm run demo:manifest` из корня репозитория и перезагрузите страницу |
| `/healthz` отвечает, но `sources: []` | Откройте страницу по HTTP; убедитесь, что MCP-клиент инициализировал сессию (relay запускается первой сессией); проверьте доступ к CDN |
| В OpenCode нет инструментов `webmcp-demo` | Сервер не запущен или OpenCode стартовал раньше него; запустите `npm run demo:webmcp` и переподключите MCP-сервер через `/mcps` |
| В `tools/list` только 3 инструмента | Страница не подключена; откройте вкладку и проверьте `sources` в `/healthz` |
| Ошибка `Port 9333 is already in use by a non-WebMCP service` | Порт занят несовместимым процессом; освободите его. Совместимый relay приведёт к режиму `client`, а не к ошибке |
| `401 unauthorized` на `/mcp` | Задан `WEBMCP_TOKEN`; передайте `Authorization: Bearer ...` или `X-API-Key`, либо уберите токен |
| Страница не подключается после смены `WEBMCP_RELAY_PORT` | Embed ищет relay в диапазоне `9333`–`9348`; верните порт в диапазон или добавьте `data-relay-port` в `app.mjs` |
| Инструменты отвечают устаревшими данными | Пересоберите манифест и перезагрузите страницу; код `lib/` и данные корпуса обновляются независимо |
| `focus_entity` возвращает `... is not rendered on this page` | Проверьте точное имя узла через `search_entities`; передавайте идентификатор из результата поиска |

## 12. Ссылки

- `demo/browser/server.mjs` — HTTP/WebSocket/MCP-сервер.
- `demo/browser/app.mjs` — сборка страницы и регистрация инструментов.
- `demo/browser/build-manifest.mjs` — сборка снимка корпуса.
- `lib/wiki-web-page.mjs` — `initOverviewPage` и `registerOverviewWebMcp`.
- `etc/web-mcp-agent/README.md` — готовый OpenCode-workspace.
- `etc/web-mcp-agent/AGENTS.md` — правила работы агента со страницей.
- `temp/reports/local-web-mcp.md` — локальный отчёт о первоначальной
  реализации и end-to-end проверке (вне git).
- `temp/plans/web-mcp-extension.md` — локальный нереализованный план расширения
  управления состоянием страницы (вне git).
