# IaC/Platform

When infrastructure as code (IaC) or a platform provisions, updates, or retires resources, trace what the change can affect. Include shared resources even when deployment plays a secondary role.

## Bound the change

Identify the requester, affected tenants, and any policy engine that can deny the operation. Separate the [control plane](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/control-planes) that manages resources from the data plane that serves workloads. If provisioning stalls, determine whether existing tenants can still work. Measure time to readiness and workload availability separately when both matter.

Where callers share a [module interface](https://developer.hashicorp.com/terraform/language/modules/develop), check its inputs, defaults, and outputs with a representative caller. For a managed resource, compare its declaration with its [observed status](https://kubernetes.io/docs/concepts/overview/working-with-objects/#object-spec-and-status). A `contract_test` can verify these interfaces.

If several features need the same policy checks or deployment state, establish missing pieces with one resource first. Where a policy restricts changes, verify that it permits an authorized change and rejects one outside its scope.

## Verify the transition

Compare the approved revision, recorded resource identities, and live objects. If another process manages a field, identify its owner before correcting drift. If writers share deployment state, verify that [coordination prevents conflicting writes](https://developer.hashicorp.com/terraform/language/state/locking). A lock on one record can't protect an object that another deployment also manages.

Review the [final plan](https://developer.hashicorp.com/terraform/cli/commands/plan) for the intended target, replacements, deletions, and changes to shared resources. Refresh the review if the environment changes. Where unintended replacement risks data loss, block unauthorized destruction before applying changes. Check that the protection covers [removing a declaration](https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle#prevent_destroy) as well as editing it.

For authorized lifecycle checks, use a `runbook_probe` in an isolated environment. Apply the reviewed change, exercise the resource as its consumer, then compare the next plan with the expected state. If an operation times out, inspect what took effect before retrying. For [continuous reconciliation](https://kubernetes.io/docs/concepts/architecture/controller/), check the promised condition within its deadline. A plan showing no changes can't prove readiness.

## Decide what must survive

If a preview owns only disposable data, verify creation, use, and [cleanup](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost03-bp02.html). Compare inventories before and after teardown. Confirm shared dependencies still work and no unintended charges continue. Recreating the preview can suffice when nothing needs to persist.

If records must survive replacement, define [downtime and data loss limits](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html) independently. Before switching traffic, identify when to stop and how to handle [writes accepted after the switch](https://docs.aws.amazon.com/prescriptive-guidance/latest/best-practices-migration-cutover/cutover-stage.html). Reverting configuration can't recover those writes.

Rehearse the upgrade and recovery with known records in isolation. If recovery relies on a backup, [restore and validate it](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp04.html). Check data integrity and access through the workload. Measure how long the service was unusable and how much time elapsed between the last recoverable data point and the interruption. Compare each interval with its limit.
