# Research for Web3

Checked all sources on 2026-12-28 for the [Web3 reference](../../skills/domain-expertise/references/web3.md). Read-only clients, transaction submitters, and contract owners make different promises. The examples establish possible failures. Verify the target network, client release, and provider's guarantees before applying any mechanism or timing assumption.

## Observations and finality

Geth's [Real-time events](https://geth.ethereum.org/docs/interacting-with-geth/rpc/pubsub), updated 2023-08-16, documents subscriptions for Geth 1.4 and later. Subscriptions omit earlier events, end on disconnect, and can emit competing headers at the same height. A reorganization can retract logs and repeat them for a transaction in another block. For a provisional index, compare the corrected view with the replacement block. For a fixed historical snapshot, check its identity and contents. Neither case requires submitting a transaction.

Ethereum's [Transactions](https://ethereum.org/developers/docs/transactions/), updated 2026-12-13, describes inclusion followed by finality. A consumer making an irreversible decision needs to know which state it can rely on. Define that state before measuring lag or allowing a dependent action. The source describes one network. It supplies no universal confirmation count or waiting period.

## Approval and uncertain submissions

The final [Ethereum provider specification, EIP-1193](https://eips.ethereum.org/EIPS/eip-1193), created 2018-06-30, distinguishes explicit rejection, disconnection, account changes, and network changes. Recheck the scope of approval when the account or network changes. A missing reply after submission needs separate treatment. These events and error codes apply to conforming providers. Other clients need equivalent observations from their own interfaces.

Solana's unversioned [sendTransaction](https://solana.com/developers/docs/rpc/http/sendtransaction) documentation distinguishes node receipt from cluster confirmation. Its [getSignatureStatuses](https://solana.com/developers/docs/rpc/http/getsignaturestatuses) reference describes a bounded cache and separate execution errors and confirmation levels. Agave 4.4 adds a commitment option that earlier nodes ignore. A lookup can miss an earlier effect. Keep enough information to recover the attempt and check which history the provider actually searched.

Solana's unversioned [Retrying transactions](https://solana.com/developers/cookbook/transactions/retry) guide explains how a replacement and an original transaction can both succeed while the original remains valid. Distinguish repeating delivery of one attempt from creating another transaction. Expiration can rule out later execution without establishing whether an earlier execution occurred. If the status remains unknown, avoid another effect until reconciliation or a verified duplicate prevention rule makes the retry safe. Other networks can use different replacement rules.

## Contract behavior and cost

Solidity 0.9.0 documents the [contract interface format](https://docs.soliditylang.org/en/v0.9.0/abi-spec.html) and [NatSpec comments](https://docs.soliditylang.org/en/v0.9.0/natspec-format.html). The interface describes functions, events, and errors. Comments describe intent. The [0.9.0 breaking changes](https://docs.soliditylang.org/en/v0.9.0/090-breaking-changes.html) include removing version 1 of the application binary interface encoder. Select artifacts for the project's compiler and consumer versions.

The final [ERC-20 standard](https://eips.ethereum.org/EIPS/eip-20), created 2015-11-19, requires a transfer event even for a zero amount. A matching function signature alone can't demonstrate conformance. Scope conformance tests to the standards and extensions the project claims.

Ethereum's [Gas and fees](https://ethereum.org/developers/docs/gas/), updated 2026-11-23, distinguishes computational work from its unit price. A failed execution can incur a fee. If a product caps user costs, check charges under the stated conditions and account for failed execution. A computation limit alone can't establish the price a user pays on a variable fee schedule.

Ethereum's [contract testing](https://ethereum.org/developers/docs/smart-contracts/testing/) and [formal verification](https://ethereum.org/developers/docs/smart-contracts/formal-verification/) guides, both updated 2026-11-09, cover isolated integration tests and properties that hold across operations. Compare balances before and after permitted transfers and rejected attempts. Define allowed exceptions such as fees. A finite sequence establishes only the cases it exercises. An isolated deployment can't establish production finality or fees.

## External inputs and administrative authority

Chainlink's [data feed responsibilities](https://docs.chain.link/data-feeds/developer-responsibilities) and [feed API reference](https://docs.chain.link/data-feeds/api-reference) describe application-level contingency checks and the round update timestamp in the version 3 aggregator interface. A transfer based on an external observation can use stale information. Test the agreed response to a missing or expired reading. A feed timestamp alone can't establish the accuracy or age of the underlying observation.

Ethereum's [Upgrading smart contracts](https://ethereum.org/developers/docs/smart-contracts/upgrading/), updated 2025-10-21, describes state migration and who controls a change. Where upgrades exist, check who can authorize the transition and which balances and permissions it preserves. Apply the authority check to any pause control the project already provides. The guidance doesn't require adding an upgrade or pause mechanism.
