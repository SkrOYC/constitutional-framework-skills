# Web3

Identify who reads ledger state, authorizes a change, submits it, and relies on the result. Follow only the paths the product exposes. Check the target network's rules for when an [observation becomes final](https://ethereum.org/developers/docs/transactions/).

## Read ledger state

For a read-only explorer, define which network and block a result describes. State whether users can see provisional results and how far the view can lag. Trace the source, any index, and the displayed result. Point to the query and event schemas that consumers use.

If a shared read path is missing, start with one known block and compare the displayed result with its records. A read-only path needs no transaction submission or contract deployment.

If the view includes provisional blocks, a [chain reorganization](https://geth.ethereum.org/docs/interacting-with-geth/rpc/pubsub) can remove or repeat events. Identify who corrects the view. Replay a replacement block at the same height and verify that displaced entries disappear without duplicating retained entries.

## Submit a transaction

If a user authorizes a change, specify the account, network, intended effect, and any fee limit. Trace the trust boundaries between the client, signer, submission service, and ledger. Check that a [rejection or account change](https://eips.ethereum.org/EIPS/eip-1193) can't apply earlier approval to a different request.

Use a `state` view to distinguish [submission acknowledgment](https://solana.com/developers/docs/rpc/http/sendtransaction), execution result, and finality. Record how to correlate the user's intent with each attempt across restarts. A timeout or [missing status](https://solana.com/developers/docs/rpc/http/getsignaturestatuses) can leave the outcome unknown. Reconcile with authoritative history before [retrying a change](https://solana.com/developers/cookbook/transactions/retry) that might take effect twice. If the evidence is inconclusive, preserve the unresolved state and identify who can resolve it.

In an isolated test, interrupt submission before the client learns whether the network accepted the request. Restart the client and try to submit the same intent again while the outcome is unknown. Check what the user sees. Exercise both a delayed success and an attempt that never took effect. Verify that recovery permits a safe retry when warranted and the intended change takes effect at most once.

For a transfer, also lose the reply after successful execution. Verify that the client reports the recorded outcome and the recipient receives one credit. For a rejected transfer, check that no credit appears. If cost matters, measure computation and [fees](https://ethereum.org/developers/docs/gas/) separately, including charges for failed execution where applicable.

## Enforce contract rules

For public contracts, pair the [machine-readable interface](https://docs.soliditylang.org/en/v0.9.0/abi-spec.html) with the meaning of operations, events, and errors. For a [standards claim](https://eips.ethereum.org/EIPS/eip-20), identify the applicable version and use a `contract_test` to verify required behavior through that interface.

For value movement, use a `value-flow` view to identify who can change balances and which callers lack authority. If contract owners lack shared deployment tooling, start with one deployment in an isolated test network. Use `invariant` to check [balance rules](https://ethereum.org/developers/docs/smart-contracts/formal-verification/) across permitted and unauthorized attempts. Account for any authorized fees or issuance.

If an [external feed](https://docs.chain.link/data-feeds/developer-responsibilities) controls a transfer, test missing and stale readings against the agreed failure behavior. If operators can pause or [upgrade a contract](https://ethereum.org/developers/docs/smart-contracts/upgrading/), verify who can act and which balances and permissions must survive.
