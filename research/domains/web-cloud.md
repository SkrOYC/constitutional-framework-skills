# Research for Web/Cloud

Checked all sources for the [Web/Cloud guidance](../../skills/domain-expertise/references/web-cloud.md) on 2026-12-28. A service can expose a page, a request interface, or a message stream. The consumer and the effect of each operation determine which checks matter.

## Caller outcomes and measurements

Google's [Implementing SLOs](https://sre.google/workbook/implementing-slos/), chapter 2 of *The Site Reliability Workbook* (2018), distinguishes success, latency, and degraded responses. It explains how measurement location and time window affect coverage. Server logs omit requests that never arrive. A fast acknowledgment can also conceal work that fails later. If users depend on completion, observe the final outcome and measure its latency separately. The example thresholds in the book don't establish project goals.

The W3C [explanation of status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) interprets [Web Content Accessibility Guidelines 2.2, criterion 4.1.3](https://www.w3.org/TR/WCAG22/#status-messages), December 12, 2024, level AA. A search page can display a result count without changing focus. Assistive technology needs a way to identify that message. The result list itself falls outside this criterion. Checking the count alone leaves other accessibility requirements untested.

The FinOps Foundation's unversioned [Unit Economics](https://www.finops.org/framework/capabilities/unit-economics/) guidance relates spending to units such as requests or completed transactions. Choose a unit that reflects the budget owner's concern. A cost per request can fall as retries increase even when total spending rises. Account for volume, shared costs, and the budget period.

The [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/framework.html), November 16, 2026, [REL13-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html), distinguishes downtime from lost data and addresses dependencies. If a service relies on records another team owns, check the upstream recovery commitment before promising a faster recovery. A read-only client doesn't automatically own a backup process.

## Authorization and contract boundaries

The unversioned [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request) calls for checking access to each requested object at a trusted point. A page can hide a control while another caller reaches the same operation. A permitted action paired with a denied action on the same record tests both overrestriction and exposure. Use the project's actual ownership model.

[OpenAPI 3.2.1](https://spec.openapis.org/oas/v3.2.1.html) describes request operations and responses. [AsyncAPI 3.1.0](https://www.asyncapi.com/docs/reference/specification/v3.1.0) describes message channels, operations, and sending or receiving roles. Sender and receiver contracts can differ. Use the artifact consumed by each interface and verify one integration before dependent work. Neither specification proves runtime delivery, authorization, or duplicate suppression. The baseline's generated clients, shared page components, and migrations make sense only when consumers depend on them.

## Retries and duplicate effects

[RFC 9110, sections 9.2.1 and 9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2), June 2022, distinguishes safe operations from those whose intended effect remains the same under repetition. A search can return different matches on a retry without requesting a change. Inspect the actual operation if it also places a reservation or incurs a charge.

Marc Brooker's [Timeouts, retries, and backoff with jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter), December 5, 2019, explains how nested retries multiply load. Timeouts bound waiting and leave the remote outcome uncertain. Include automatic attempts by dependencies in the budget. A slower retry can help with transient faults, but it can't correct invalid input.

Malcolm Featonby's [Making retries safe with idempotent APIs](https://builder.aws.com/content/3Ev0BENTyBr0XxzRk5FDZzgNYos/making-retries-safe-with-idempotent-apis), January 15, 2021, covers caller identifiers, atomic updates, late arrivals, and conflicting inputs. Equal inputs can represent different orders. A local record alone can't establish what a remote service committed. Check the remote operation's contract and exercise the gap between commitment and acknowledgment.

Stripe documents distinct behavior for [idempotent requests](https://docs.stripe.com/api/idempotent_requests) in API v1 and v2. The first can replay a stored error. The second can resume incomplete work. Stripe's [webhook guidance](https://docs.stripe.com/webhooks#handle-duplicate-events) describes duplicate delivery and distinct events for the same underlying change. This motivates counting committed effects under concurrent delivery, including separate legitimate operations. The provider's retention period and response behavior don't generalize to other services.
