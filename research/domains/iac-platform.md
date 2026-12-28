# Research for IaC/Platform

Checked all sources for the [infrastructure as code (IaC) and platform guidance](../../skills/domain-expertise/references/iac-platform.md) on 2026-12-28. The deciding facts are who controls each resource, what depends on it, and which data must survive the change.

## Management and service boundaries

Microsoft's [Considerations for multitenant control planes](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/control-planes), updated November 16, 2026, separates administrative work from tenant activity. A management outage might block provisioning while tenants continue using their resources. Test both paths when that distinction affects availability. An operator can perform management tasks manually. A separate deployed control service needs its own justification.

The Kubernetes [object model](https://kubernetes.io/docs/concepts/overview/working-with-objects/#object-spec-and-status) distinguishes declared intent from reported status. [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/) observe resources and act to reconcile differences. The system as a whole can keep changing. These references describe the [1.38 release series](https://kubernetes.io/releases/). For an asynchronous operation, verify the relevant resource condition and the consumer's ability to use it. Waiting for all activity to stop can block a correct deployment.

## Shared state and change review

The following HashiCorp references cover Terraform 1.17.x. The [1.17 upgrade guide](https://developer.hashicorp.com/terraform/language/upgrade-guides) describes its compatibility commitments. Check provider, storage, and policy behavior for the project's selected versions.

[Creating modules](https://developer.hashicorp.com/terraform/language/modules/develop) describes input variables and output values as the interface between modules. [Terraform policy](https://developer.hashicorp.com/terraform/policy) distinguishes warnings from enforcement and explains when data becomes available for evaluation. Verify allowed and prohibited changes at the point that can stop the operation. Exercise one resource through missing shared components before consumers depend on them. For a change confined to input validation, a caller check can suffice.

[Purpose of state](https://developer.hashicorp.com/terraform/language/state/purpose) explains how declared resources map to remote objects. [State locking](https://developer.hashicorp.com/terraform/language/state/locking) depends on the storage backend. Two writers can target the same object through separate state records. Check ownership and concurrency controls together. A successful isolated run gives no evidence about overlapping changes.

The [plan reference](https://developer.hashicorp.com/terraform/cli/commands/plan) explains why a preview can become stale. The [lifecycle reference](https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle#prevent_destroy) shows that removing a declaration can also remove its destruction guard. This motivates checking the final proposed changes against the resource inventory. Test removal and replacement alongside a permitted update. If another controller owns a field, forcing the recorded value back can undo a legitimate change.

Amazon's [Making retries safe with idempotent APIs](https://builder.aws.com/content/3Ev0BENTyBr0XxzRk5FDZzgNYos/making-retries-safe-with-idempotent-apis), January 15, 2021, illustrates resource creation after a timeout. Inspect the actual resource identity before resuming an interrupted operation. A fresh request can create a second resource when the first succeeded.

## Resource lifetime and recovery

The following three practices come from the November 16, 2026, edition of the [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/framework.html).

[COST03-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost03-bp02.html) ties decommissioning to ownership, usage, dependencies, and cost. If preview data is disposable, verify recreation and inspect the inventory for billable resources after cleanup. A temporary environment can reference persistent storage. Its name or expiration date gives no authority to delete shared records.

[REL13-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html) defines separate limits for downtime and lost data. [REL09-BP04](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp04.html) recommends restoring backups in isolation and checking integrity, accessibility, and timing. Include known records across the transition to expose a restore that silently loses recent changes. A restore-only measurement omits detection and traffic switching. Disclose that gap when the service objective covers the entire interruption.

The [cutover guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/best-practices-migration-cutover/cutover-stage.html) in AWS Prescriptive Guidance, published October 31, 2022, distinguishes rollback before and after accepting writes. If the replacement accepted updates, redirecting traffic can leave them behind. Establish the stop condition, the decision owner, and how to preserve those writes. Rehearse the chosen recovery path with representative data before relying on it.
