# toollint

A small TypeScript CLI that checks tool-calling JSON schemas for missing required fields.

```sh
node --experimental-strip-types src/schema-lint.ts tools/*.json
```

Each issue prints `file:tool: path: severity: message`. The command exits with 1 when an error is found and 0 when the schemas are clean. Run the tests with `npm test`.
