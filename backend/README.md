# Private pool API and GitHub Pages migration
The public dashboard uses fixed read-only endpoints on the separately hosted Worker, while continuing its original price feeds and layout. No signing keys are used.

The backend receives the wallet addresses, real positions, transaction identifiers and historical checkpoints exclusively via private runtime environment bindings:
- POOL_CONFIG_0, POOL_CONFIG_1, ...: contiguous JSON chunks for private position, mint, pool, ticks, wallet and record configuration.
- POOL_LEDGER_0, ... and POOL_RANGES_0, ...: private ledger and range snapshots.
- POOL_ALIAS_KEY: retained random HMAC key (never expose or regenerate casually).
- POOL_RPC_URL: optional authenticated Helius mainnet URL, stored as a runtime secret only. Never use a private wallet key.
- POOL_PUBLIC_ORIGIN: public dashboard origin used for CORS.

Endpoints: GET /api/position, /api/ledger, /api/ranges, /api/costs, /api/costs-known, /api/recovery; /health checks public provider health. No arbitrary RPC forwarding. Errors are generic, fields are explicitly allowlisted, and public receipts use opaque IDs instead of transaction explorer URLs. The client keeps local preferences and migrated cost-review selections. Public metric sequences can still be correlated with blockchain activity.

Runtime cache is isolate-local; snapshots remain private and allow reconstruction from finalized history. A stale saved snapshot is not a successful live reading. A persistent private checkpoint store is recommended as history grows.

Tests: node --test backend/privacy.test.mjs
Previous commits and other branches can still expose previously public identifiers. Do not force-push/rewrite the existing history without explicit approval.
