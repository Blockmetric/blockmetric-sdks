# Contributing

Thank you for taking the time to improve the SDKs.

## Reporting a problem

[Open an issue](../../issues/new/choose) and include the package version, your runtime, the call you made and the request
ID from the response. Please never post an API key.

- **Wrong data:** use the [data form](https://blockmetric.io/help?topic=incorrect-data#contact), it reaches the data team directly.
- **Security:** follow [SECURITY.md](SECURITY.md), never a public issue.

## Pull requests

Small, focused changes are easiest to review. For larger ones, please open an issue first.

Some files are generated from the OpenAPI document and are replaced with every release:

- `packages/typescript/src/types.gen.ts` and `config.gen.ts`
- `packages/python/blockmetric/types.py` and `_config.py`
- `packages/mcp/config.mjs` and `tools.json`

If something in them is wrong, describe it in an issue and we will correct the source.

## Running the tests

```bash
# TypeScript
cd packages/typescript && npm install && npm run build

# Python, standard library only
cd packages/python && python -m unittest discover -s tests

# MCP server
node --check packages/mcp/server.mjs
```

The tests use a local test server. They need no key and send nothing to the API.

By contributing you agree that your work is released under the licence of the folder you change: Apache 2.0 for
`packages/`, MIT-0 for `examples/`.
