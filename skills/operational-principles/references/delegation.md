# Delegation and handoffs

Keep ownership clear when work crosses roles. Use the project's existing plan or handoff record for decisions and progress.

## Give a focused brief

For a worker assigned a compatibility fix, a lead can send a brief like this one.

> Load `implementing-milestones`. At revision `a41b39d`, make the importer accept the previous export format through the version adapter. Follow the compatibility policy in the import contract. Limit writes to the adapter and import tests. Keep the export format unchanged. Show that both supported versions import and that malformed input fails. Return results to the epic lead without committing. Escalate any ambiguous mapping before implementing it.

Supply the host's actual reporting route and checkout. If the child can't use your installation, explain how to load the same revision through the host's supported method.

## Resolve a surprise

Suppose the previous format omits a field that the importer requires. The worker identifies the failing input, traces both formats, and compares deriving the value with rejecting the record. The worker recommends deriving it only when the source data determines a unique value.

The epic lead can approve a mapping that preserves every required outcome. If the choice changes the compatibility guarantee, the lead escalates to the wave lead. A reserved decision goes to the operator through the highest lead. Meanwhile, work on independent inputs can continue.

After the ruling, resume the original worker's unfinished assignment when the host permits. For an authorized repair after review, assign a fresh fixer. Give the independent reviewer the reviewed revision, findings, repair revision, and relevant evidence.

## Resume without duplicating work

Preserve the revision, owner, task handles, source of authority, decisions, completed work, outstanding checks, next action, and stopping point. Check those facts against the repository and active jobs. Distinguish a sent instruction from one the recipient applied.

Use completion events and the agreed conditions for checking progress. A running check or a wait for a shared resource can explain an unchanged working tree. Confirm the previous owner can no longer write before assigning a replacement.
