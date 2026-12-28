# Boundary decisions

Trace one realistic change through the public interface. Compare the responsibility that stays inside the boundary with the decisions each caller must make.

## Keep ownership with the interface

Suppose several callers write a document by opening a draft, checking the version, saving, and discarding the draft on failure. A wrapper that forwards these calls leaves each caller responsible for their order and cleanup. Deleting the wrapper removes little beyond forwarding.

A single save operation can own version checks, cleanup, and the distinction between a conflict and a failed write. Callers supply a document and expected version. Deleting this boundary distributes the failure protocol across callers. Verify that a stale write preserves the saved document and a valid write succeeds.

If callers can import a private writer, inspect how the project controls visibility. Restrict that path where authorized. A useful diagnostic identifies the import and names the public save operation.

## Distinguish a shared rule from similar code

Suppose preview and submission independently decide whether a document can be saved. Both implement one eligibility rule. Report the duplicate even if they agree on every observed input. If preview accepts a stale draft that submission rejects, cite that case separately.

If preview must show incomplete work, a different policy can justify different checks. Identify the common decision before combining any logic. Avoid coupling independent policies merely because their implementations look alike.

## Check the compatibility promise

If clients upgrade separately, exercise a supported earlier client against the proposed interface. A test that upgrades both sides together can hide a break. If the owner requires coordinated upgrades, verify that the build covers all consumers and that deployment preserves that assumption. Don't invent support for earlier clients.
