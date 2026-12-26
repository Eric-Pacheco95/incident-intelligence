# Incident Intelligence

[Open the live demo](https://eric-pacheco95.github.io/incident-intelligence/) · [Sample records](records.json) · [Search engine](search.js) · [Evaluation](evaluate.js)

A file export reports success. The recipient can only find 13 of 18 reports. Search the symptoms across past incidents and runbooks, then hand the original record to whoever is investigating.

This tool runs locally with Node.js. You can use the same index in a browser, import it into an app, connect an MCP client or ask an installed Ollama model to rank the evidence.

[![Incident results with the matching terms and original record.](preview.png)](https://eric-pacheco95.github.io/incident-intelligence/)

## Quick start

Use Node.js 22 or later. The CLI and browser require no dependency installation.

```sh
git clone https://github.com/Eric-Pacheco95/incident-intelligence.git
cd incident-intelligence
node cli.js "13 of 18 reports after export retry"
node web.js
```

Open [the local browser](http://127.0.0.1:8870). The first query should surface `INC-412`. Try `payroll tax deadline` to see an unsupported query.

## Bring your own records

Save a UTF-8 JSON array as `cases.json` outside the repository. Use a unique ID per entry. The example below is fictional.

```json
[
  {
    "id": "RB-42",
    "service": "fulfillment",
    "title": "Parcel export delayed",
    "body": "Compare shipment IDs with the destination ledger before retrying the export."
  }
]
```

```sh
node cli.js "parcel export" --file ../cases.json --service fulfillment --json
```

The `--file` option takes a path relative to the working directory or an absolute path. The input limit is 5 MB and 5,000 records. ID and service are limited to 80 characters each, title to 240 and body to 8,000. The importer keeps only these fields. Exit codes are 0 for evidence, 1 for insufficient evidence and 2 for invalid input or a runtime error.

In the browser, **Open JSON** builds an in-memory index in the current tab. Use your own controlled installation and an approved export for internal data. The bundled examples are synthetic.

## Use from JavaScript

```js
import {buildIndex} from './search.js'

const search = buildIndex([
  {id:'R1', service:'billing', title:'Rate limit', body:'Invoice sync returned 429.'}
])
console.log(search('invoice sync', {service:'billing', limit:2}))
```

The result contains a status and a ranked evidence array. Each entry carries the four original fields, matched terms and a score. Use the original ID when sharing a result. The score orders matches within a query and has no probability interpretation.

## Connect an MCP client

Run `npm ci --ignore-scripts` in this folder to install the [MCP SDK](https://modelcontextprotocol.io/docs/sdk). In a client that accepts JSON server configuration, replace both paths with absolute paths on your machine.

```json
{
  "mcpServers": {
    "incidents": {
      "command": "node",
      "args": ["/absolute/path/to/mcp.js", "/absolute/path/to/cases.json"]
    }
  }
}
```

Omit the second argument to use sample records. The stdio server reads one file at startup. Restart it after updating the file. It exposes one read-only tool, `search_incidents`, with `query`, optional `service` and optional `limit` (1–10). Clients cannot choose another file at query time. Only connect trusted clients permitted to see the records. Retrieved notes can contain untrusted instructions.

## Optional local model

With a compatible model already running in [Ollama](https://docs.ollama.com/capabilities/structured-outputs), substitute its local name.

```sh
node cli.js "paused export delivery queue" --ollama qwen3:8b
```

This explicit option sends the query and up to three candidate records to the loopback Ollama endpoint. Use an installed local model. The model can select IDs or abstain. Unknown and duplicate IDs are rejected. The displayed evidence always comes from the indexed text. A valid ID can still be irrelevant, so the operator verifies applicability.

## Architecture

```mermaid
flowchart LR
  A[JSON records] --> B[Validate and index]
  B --> C[Service filter and term ranking]
  C --> D[Browser or MCP]
  C --> E[CLI]
  E --> F[Optional local ID selection]
  F --> G[Original source excerpts]
  E --> G
```

[Search](search.js) gives more weight to title hits and rare terms in the selected service. It requires meaningful overlap and caps output at three by default. Very short queries, synonyms and acronyms can still miss useful records. The lexical index makes offline searches reproducible. [Model selection](sources.js) only sees the shortlist and cannot recover a missed record.

## Verify

```sh
npm ci --ignore-scripts
npm test
npm run evaluate
```

Tests exercise the CLI, a real SDK client/server round trip, service isolation, malformed inputs and model response validation. The sample evaluation checks top hits, a two-source question and abstentions on a small fictional corpus. Add labeled cases from your own domain before drawing conclusions about retrieval quality.

## License

[MIT](LICENSE) © 2026 Eric Pacheco.
