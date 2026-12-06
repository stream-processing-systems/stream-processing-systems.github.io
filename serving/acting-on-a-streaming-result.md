# Acting on a streaming result

> Use a streaming estimate for a warning and see what it takes to enforce a strict limit under concurrent requests.

Source: https://stream-processing-systems.github.io/serving/acting-on-a-streaming-result/

On the AI assistant's [usage dashboard](https://stream-processing-systems.github.io/serving/reading-a-live-result.md), the
owner of `acme` can see tokens and an estimated cost. The processor uses
[the rate in effect when a request finished](https://stream-processing-systems.github.io/tables/joining-events-with-changing-reference-data.md)
to turn usage into credits, the service's own units of cost. The account
has a daily allowance of six credits, and the dashboard now shows an
estimated five used.

The service wants to warn the owner at five credits and refuse requests
that would take the account past six. Two new requests arrive together,
each of which could use one credit. Which decision can the service make
from the streaming estimate?

## When to request a warning

The service requests a warning when the estimate for the current day
first reaches or exceeds five credits. A late usage record might take
the total from 4.8 straight to 5.2. The warning can say "Your recorded
usage has reached the warning threshold." If input arrives late, the
owner may get the message after actual usage has already gone further.

Both a new update above five and a
[replay of old updates](https://stream-processing-systems.github.io/distribution/consumer-groups-and-replay-in-kafka.md)
can meet the same condition. The service saves a send request in its
[outbox](https://stream-processing-systems.github.io/reliability/one-result-one-external-effect.md) with a unique
key made from the account, allowance period, and threshold. It keeps
that key after delivery so a replay cannot create another send request
for the same day. The rule checks the day the estimate covers and
creates requests only for the current day.

The sender reads pending requests from the outbox, including after a
restart. It retries delivery with the same key. If the acknowledgment
gets lost after delivery, the absence of a duplicate depends on how
long the receiving service can
[recognize that key](https://stream-processing-systems.github.io/reliability/one-result-one-external-effect.md).

A correction from 5.2 down to 4.9 updates the dashboard. A message
already sent stays sent, and the next rise above five uses the same
warning identity for that day. This is the service's policy for an
estimate that can change after the owner has seen it.

## Two requests can read the same remaining allowance

Now suppose the service checks the dashboard total before starting each
request. Both requests read five before either starts. Each concludes
that five plus one fits within six. If both use their full credit,
actual usage reaches seven.

![Both requests read five before either starts, then each uses one credit.](https://stream-processing-systems.github.io/serving/diagrams/two-checks-one-balance.svg)

This can happen even when five is the exact total at the time of both
reads. The checks leave the remaining credit available for someone
else to spend. A delayed estimate introduces another problem because
it can omit work that already finished.

## Check and reserve in one operation

Before starting work, the service can ask a component that owns the
account's allowance to reserve enough credits for the request. That
component keeps track of settled usage and reservations for work
that may still consume credits. It preserves an **invariant**, a
condition that must hold after every update. For each account and day,
settled usage plus outstanding reservations must stay at or below six.
In this example, a request draws from the allowance for the day it was
admitted, even if it finishes after midnight. The dashboard groups
usage by completion day, so the two daily totals can differ.

Suppose the allowance record has five credits settled and no
reservations. The component checks the remaining allowance and records
a reservation of one credit in the same atomic operation. The second
request faces the updated balance.

| Step | Settled | Reserved | Available |
| --- | ---: | ---: | ---: |
| Before the two requests | 5 | 0 | 1 |
| First request reserves 1 | 5 | 1 | 0 |
| Second request is refused | 5 | 1 | 0 |
| First request finishes and settles at 0.7 | 5.7 | 0 | 0.3 |

Settlement replaces the reservation with the actual charge in one
operation. The service counts each completion once using the
reservation's identity. When a canceled request can no longer consume
credits, the service settles any amount already used and releases the
rest in the same operation. Canceling after spending 0.7 leaves 0.3
available, just as in the completion shown in the table.

In PostgreSQL, a transaction can use `SELECT FOR UPDATE` to read and lock
the allowance row for the account and day. It updates that row to
record the reservation before releasing the lock at commit.[^1] With
the default Read Committed isolation level, a second transaction doing
the same waits for the first to commit and then reads the updated row.[^2]
Every path that can reserve or settle credits has to follow the same
coordination rule.

One credit must be a reliable upper bound on this request's cost. If the
request can consume more, the service must reserve a higher bound or
obtain more credit before allowing the work to use it. If the allowance
component cannot confirm a reservation, the service waits or refuses the
request to preserve the strict limit.

## Retry the same decision

Suppose the reservation commits and the response is lost. The caller
keeps the original request ID on a retry. The allowance component
records that ID and its decision together, so a retry can retrieve the
decision without reserving more credit. The caller uses a new ID for a
new request. Reusing the old ID with different request details is an error.

If a worker receives a command to start the approved work, the worker
also needs a way to recognize a repeated command. A single reservation
would cover too little if two copies of the work ran under it. The
reservation and the external start each have their own retry boundary.

As requests finish, the service publishes usage records for the
dashboard and its warning rule. Admission can still enforce the cap
while the processor falls behind. The owner sees an older estimate and
may receive the warning too late to act on it. The team needs
to be able to tell where that delay is building up.

## What to remember

- A streaming estimate can drive a warning. Set a policy for delays, corrections, and repeated delivery attempts.
- A strict cap requires an atomic check and reservation against the same allowance, with a bound the work can honor.
- Keep request identities across retries and account for repeated commands at the worker.

## References

[^1]: [PostgreSQL 17, Row-Level Locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS).
[^2]: [PostgreSQL 17, Read Committed Isolation Level](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED).
