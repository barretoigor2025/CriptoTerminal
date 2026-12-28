# Private pool API — staged migration (not wired to production)
The existing GitHub Pages dashboard remains unchanged until a matching backend
deployment and complete client migration can be validated.

The Worker accepts only GET /api/position, /api/ledger, and /api/ranges. RPC
requests originate server-side. Responses are projected through allowlists and
identifiers are replaced with stable keyed aliases. There is no general RPC proxy.
The browser origin is configurable; CORS is not authentication.

Runtime secrets (never commit actual values):
- POOL_CONFIG_0, POOL_CONFIG_1, ...: contiguous chunks of one JSON document
  containing position, positionMint, whirlpool, tickArrays, wallets, rangeSeed,
  pastPositions, externalDeposits (array of [transaction identifier, USD]).
- POOL_LEDGER_0, ...: chunks of the existing private ledger snapshot.
- POOL_RANGES_0, ...: chunks of the existing private range snapshot.
- POOL_ALIAS_KEY: randomly generated, at least 32 characters, retained across deploys.
- POOL_PUBLIC_ORIGIN: exact origin of the existing public frontend.

Deploy the Worker with worker.mjs as its entry point and runtime secret bindings.
Do not use build-time client variables. Keep snapshots and old raw histories out
of any public artifacts. The backend uses read-only RPC, not wallet signing keys.
The current implementation caches in isolate memory; durable private checkpoint
storage and server endpoints for the recovery, network costs and range closure
checks must be completed before switching the live dashboard.

Run: node --test privacy.test.mjs
