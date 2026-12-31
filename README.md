# Talvyr

Coding-agent evaluation infrastructure focused on trusted grading, crash recovery and reproducible evidence.

Start with the [implementation order](build-docs/README.md#implementation-order) and its [end-state diagram](build-docs/06-DELIVERY-OPERATIONS.md#end-state-workflow). The [first scripted slice](build-docs/08-FIRST-SCRIPTED-SLICE.md) has the fixture and replay steps.

The Linux fixture probe reproduced the base failure and the reference fix passed. Control-plane/execution implementation and product acceptance tests are pending.

The [read-only dashboard](dashboard/README.md) is implemented for example data and imported public report snapshots. Run `npm run dashboard` (PowerShell: `npm.cmd run dashboard`) and open http://127.0.0.1:4173. It is not connected to a live ledger. The [dashboard research](build-docs/09-DASHBOARD-RESEARCH.md) explains the scope using Google SRE, Anthropic and Langfuse.
