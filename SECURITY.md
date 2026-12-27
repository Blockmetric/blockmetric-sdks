# Security policy

## Reporting a vulnerability

Please do not report security issues in public GitHub issues, discussions or pull requests.

Report them privately through the contact form of the Blockmetric website with the topic **Security**:

**https://blockmetric.io/help?topic=security#contact**

You can also use GitHub's private vulnerability reporting on this repository (Security › Report a vulnerability).

Please include:

- the affected package (`blockmetric` on npm or PyPI, `blockmetric-mcp`) and version, or the affected API endpoint or
  MCP tool;
- a description of the issue and its impact;
- steps to reproduce, or a proof of concept;
- a reply address, so we can follow up.

Never include a working API key, webhook secret or someone else's data. If a key of yours was exposed, revoke it on
[blockmetric.io/account/api](https://blockmetric.io/account/api) right away.

## What to expect

We confirm receipt, keep you informed while we investigate, and credit you in the release notes if you wish once a
fix is released. Please give us reasonable time to fix the issue before you disclose it.

## Scope

- The packages in this repository: the TypeScript SDK and CLI, the Python SDK and CLI, and the MCP server.
- The Blockmetric API (`api.blockmetric.io`) and the remote MCP server (`api.blockmetric.io/mcp`), as far as a report
  concerns how the packages use them.

Out of scope: denial-of-service tests, automated scans that create heavy load, social engineering, and anything that
accesses data of other users. The API terms ([blockmetric.io/terms](https://blockmetric.io/terms)) apply to every test.

## Supported versions

Security fixes go into the newest release of each package. The SDKs and the MCP server share one version line; please
update to the newest version before reporting.

## Design notes

- Every MCP tool is read-only and issues `GET` requests to the Blockmetric API; nothing is written or traded.
- The local MCP server and the SDKs read the key from the environment and send it to no address but the configured
  API address. The MCP server never writes the key to stdout.
- Webhook signatures are verified in constant time (`blockmetric/webhooks` in TypeScript, `blockmetric.webhooks` in
  Python).
