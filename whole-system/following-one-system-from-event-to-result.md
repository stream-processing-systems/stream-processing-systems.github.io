# Following one system from event to result

> Follow a delayed usage record through pricing, the dashboard, and recovery. See which decisions use the estimate and which depend on the allowance balance.

Source: https://stream-processing-systems.github.io/whole-system/following-one-system-from-event-to-result/

The owner of the `acme` account opens our AI assistant's
[usage page](https://stream-processing-systems.github.io/serving/reading-a-live-result.md) and sees three credits
used today. A request completed before a rate change, but its usage
record is still on the way. The owner expects a warning at five credits.
Meanwhile, the gateway has to decide whether the next request fits
within the account's daily allowance of six credits.

When the late record arrives, the usage processor adds two credits and
updates the table behind the page. It then stops before saving its
progress. How can the replacement continue the calculation, and what can
the service decide from the five credits it shows?

## From admission to the dashboard

The [allowance service](https://stream-processing-systems.github.io/serving/acting-on-a-streaming-result.md)
reserves credit before the gateway starts work. When an approved request
finishes, the gateway sends a usage record with its own `usage_id`, the
`account_id`, the token count, and the completion time. Records for
`acme` enter the same Kafka
[partition](https://stream-processing-systems.github.io/distribution/splitting-a-log-into-partitions.md), so the
processor can read them in log order and keep one daily total for the
account. That total includes the records it has accepted for requests
completed on the same UTC day.

The processor also reads the history of rates from the
[changes captured from the plans database](https://stream-processing-systems.github.io/distribution/capturing-changes-from-a-database.md).
The account ID selects the rate history. The request's completion time
selects the version that was in effect. The processor turns the tokens
into credits, the service's units of cost, and publishes the token and
credit totals together.

![The allowance service approves the request before execution. The completed request's usage goes through the log and processor to the dashboard.](https://stream-processing-systems.github.io/whole-system/diagrams/usage-record-path.svg)

## How a late record changes the total

Suppose the [same rate change](https://stream-processing-systems.github.io/tables/joining-events-with-changing-reference-data.md)
takes effect on a different day at 15:20 UTC. The price for `acme` drops
from 0.40 to 0.30 credits per thousand tokens.
Both rate versions are available, and the processor has enough
progress on the rate input to price all three requests. The day is
still open for updates. The log records below show all the contributions
for this account so far, in the order the processor reads them.

The serving view gets a new row and revision each time the total changes.

| Log position | Usage record | Contribution | Running total | Row published |
| ---: | --- | --- | --- | --- |
| 10 | `u-107`, 4,000 tokens at 15:20:02 | 4,000 tokens, 1.2 credits | 4,000 tokens, 1.2 credits | Revision 10 |
| 11 | `u-108`, 6,000 tokens at 15:20:04 | 6,000 tokens, 1.8 credits | 10,000 tokens, 3 credits | Revision 11 |
| 12 | `u-107` again | Already counted | 10,000 tokens, 3 credits | None |
| 13 | `u-106`, 5,000 tokens at 15:19:58 | 5,000 tokens, 2 credits | 15,000 tokens, 5 credits | Revision 13 |

The account ID tells the processor which total to update. The usage ID
lets it [recognize a copy](https://stream-processing-systems.github.io/reliability/when-an-event-arrives-twice-or-never.md)
at another position. The completion time puts `u-106` under the earlier
rate even though it arrived last. Pricing it at the latest rate would
add 1.5 credits and leave the total at 4.5, below the warning threshold.
If the processor has to wait for a rate, it reports the delay and holds
back any later records for the same daily total until it can apply
the waiting record.

Each published row [replaces the previous total](https://stream-processing-systems.github.io/tables/from-changes-to-a-current-table.md).
The processor uses the position of the usage record that produced the
row as its revision. The table accepts a replacement only if it has a
higher revision for that account and day. The dashboard can still show
revision 11 while the table holds revision 13. To find the delay, the team
[traces `u-106` from completion to display](https://stream-processing-systems.github.io/operations/observing-a-streaming-system.md)
and checks which revision reaches the page. A recent row write tells
the owner when the table changed. The page reports known input delays
alongside that time.

## Replay after the row has been written

Suppose the last completed
[checkpoint](https://stream-processing-systems.github.io/reliability/recovering-a-consistent-computation.md)
covers usage through position 11. It holds the 10,000 tokens and three
credits, the IDs the processor has counted, and the next usage position,
12. It also holds the rate state and its matching read position.
The old worker writes revision 13 to the table before it fails.

The replacement restores the checkpoint and
[replays the retained input](https://stream-processing-systems.github.io/operations/restoring-and-catching-up-after-a-failure.md).
At position 12 it still recognizes `u-107`. At 13 it uses the same rate
history and adds the same two credits to the restored total. The table
already has revision 13, so repeating that write leaves the row as it is.
If the needed usage or rate history has expired, the replacement cannot
continue from that checkpoint until the team recovers the missing input
from a verified source. The dashboard can keep showing revision 13
with a message that updates are delayed because of a gap in the input.

## Which decision can use the estimate?

The warning processor makes its own estimate from the same usage and
rate history. When the estimate for today first reaches or passes five
credits, it records a send request in the
[outbox](https://stream-processing-systems.github.io/reliability/one-result-one-external-effect.md). Its unique key
includes the account, day, and threshold. The outbox keeps the key after
delivery. The processor saves its
progress past the threshold crossing only once the request is in the
outbox. On replay it creates the request if it is missing or finds the
existing one under the same key.
If a delivery acknowledgment goes missing, the sender can retry with
the same key. Suppressing a second delivery depends on the receiver
still remembering it.

Admission uses the allowance balance. Suppose it has five credits
settled, with no outstanding reservations, when two new requests
arrive. Each can use up to one credit. The
[atomic check and reservation](https://stream-processing-systems.github.io/serving/acting-on-a-streaming-result.md)
leaves the first request with a reserve of one and the second with
nothing available. If the first spends 0.7, settlement replaces its
reserve with that charge and frees 0.3. The page may still show three
throughout these decisions because its number advances as completion
records reach the processor and results reach the reader. The balance
already accounts for work that has been allowed to start.
It charges each request to its admission day. The dashboard groups
requests by completion day, so a request spanning midnight can land
on different days in the two totals.

## What to remember

- To explain a total, follow a usage ID through the log, the rate lookup, and the revision the reader sees.
- To recover that total, restore state and positions together, then check that the input and result writes can be replayed safely.
- A warning can use observed usage. A strict cap also needs to account for credit promised to work in progress before admitting another request.
