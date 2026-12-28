# Web/Cloud

Follow the operation from the person or automated client to the result they rely on. For a secondary service, trace only the calls and events that can change the assigned outcome.

## Measure what callers experience

If a service promises availability or speed, define eligible requests, success, the observation point, and the measurement window. Under representative load, measure [availability and latency](https://sre.google/workbook/implementing-slos/) separately. What fraction of requests succeed? What fraction finish within the target time? Server logs can miss failures before arrival. For queued work, distinguish acceptance from completion. Count degraded results separately when quality matters.

If a page displays a [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) in place, check that assistive technology can announce it without moving focus. For example, verify the result count separately from the search results.

When costs constrain usage, estimate spending from measured [cost per operation](https://www.finops.org/framework/capabilities/unit-economics/) and expected volume. Compare it with the budget for that period. If the service owns durable records, distinguish tolerated downtime from acceptable data loss. Compare recovery observations with the agreed [recovery objectives](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html).

## Trace access across boundaries

Map the client, service, and any downstream owner of protected data. Where access depends on identity, enforce [authorization for each request](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request) at the trusted boundary. Hiding a control leaves the service reachable. If tenants share storage, verify that the intended caller can act and that an unrelated tenant can't read or change the same record.

## Decide when a retry is safe

Classify the [intended effect](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) and check for [side effects](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.1). A read-only search needs no duplicate suppression if a retry can't trigger a second charge or repeat another consequential effect. If transient failures justify retries, cap attempts within the caller's deadline and stagger retries to avoid amplifying overload. Check attempt counts and elapsed time with a slow dependency. See [Timeouts, retries, and backoff with jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter).

A timeout can hide a completed charge. Before resubmitting, establish that the operation didn't take effect or that repetition is safe. If another service owns the effect, verify its retry guarantee. When the outcome remains uncertain and repetition can cause harm, reconcile it with that service first.

If safety depends on [recognizing retries](https://builder.aws.com/content/3Ev0BENTyBr0XxzRk5FDZzgNYos/making-retries-safe-with-idempotent-apis), scope each operation identifier to the caller. Define how long it remains valid and what happens if inputs change. Where one service owns both records, commit the identifier and effect atomically.

To verify a single charge, simulate a lost reply after success. If [duplicate events](https://docs.stripe.com/webhooks#handle-duplicate-events) can overlap, deliver them concurrently. Verify one durable effect for one operation. Where two identical orders are legitimate, confirm that each succeeds under its own identifier. Matching responses alone can't prove either outcome.

## Verify shared interfaces

When consumers share a [request contract](https://spec.openapis.org/oas/v3.2.1.html) or [event contract](https://www.asyncapi.com/docs/reference/specification/v3.1.0), check the actual operation, payload, errors, and retry semantics. If parallel work needs a shared client, identity checks, or a migration, exercise one path through the missing pieces first. Use `contract_test` for public schemas and `gherkin` for a discrete caller outcome.
