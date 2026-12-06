# Scaling a skewed workload

> Find which work another worker can take and see when partial totals can spread a busy key across workers.

Source: https://stream-processing-systems.github.io/operations/scaling-a-skewed-workload/

The usage processor now receives 1,000 records per second. Seven
hundred belong to `acme`. One worker owns that account's total and can
apply 400 records per second. The other workers have spare capacity,
yet the [backlog](https://stream-processing-systems.github.io/operations/when-the-stream-outruns-the-processor.md) for
`acme` grows by 300 records every second. The team is considering
another worker to bring the dashboard up to date.

This uneven distribution of work is **skew**. A **hot key** is a key
that receives a disproportionate share of the workload. Can another
worker take some of the work for that key?

## Find the limiting stage

The **bottleneck** is the part of the path that limits completion.
In this case the calculation [keeps state by account](https://stream-processing-systems.github.io/fundamentals/grouping-events-by-key.md).
The team can move the task that owns `acme` to another worker, but
the task still handles all 700 records per second. In Kafka Streams,
the input partitions of a topology determine the tasks that can be
assigned to threads or instances.[^1] An extra instance can take a
task. To give two tasks part of the same account's calculation, the
team would need to change how it groups and combines the work.

Before adding resources, look at throughput and waiting work for
individual tasks. Then check how much traffic the busiest keys
contribute and whether tasks spend time computing or waiting for
writes to finish.

| What the team sees | What to check | What another worker can do |
| --- | --- | --- |
| Several independent tasks wait for a free thread | Are there tasks to move, and can the destination accept more writes? | Run some of those tasks in parallel. |
| One task falls behind while others have spare capacity | How much of the task's work comes from one key? | Take separately assigned work. The hot key still needs enough capacity on its owner. |
| Many tasks wait on the same destination | Does the destination's write latency rise as more writes arrive? | Send more concurrent writes, which can make the wait worse. |

Averages can hide all three patterns. In the example, `acme` alone
exceeds what its owner can process. Moving the other accounts away from
that worker still leaves more work than it can finish.

## Split a total into partial totals

Token counts can be summed in parts. Assign each usage record to
one of two parts for its account. A rule based on the event ID can
keep retries in the same part. Run the two part keys on different
workers, each with its own state. If contributions of 100 and 40
tokens go to part A and a contribution of 60 goes to part B, the
partial totals are 140 and 60. A second stage combines them into 200
tokens for the account.

The combining stage keeps the latest total for each part. If A
publishes 100 and then 140, the second update replaces A's earlier
value. Adding both would give 300 with B's 60. The combiner uses a
[revision](https://stream-processing-systems.github.io/serving/reading-a-live-result.md) for each part to recognize
an old or repeated replacement. Each part still has to count every
usage event once. The combiner can read the partial updates for an
account from one ordered partition and use its position there as the
account row's revision.

The partial totals can cover different amounts of input. Suppose the
records arrive in the order A:100, A:40, B:60. If B has published 60
while A last published 100, the dashboard shows 160. The 40 from an
earlier record is still missing. The account row can record the input
covered by each part alongside the sum. To check the result through
a particular input position, choose that boundary in advance and save
each part's total for exactly the records through it.

Suppose measurement shows an even split of the 700 records per
second. Each part gets 350 and can handle 400. If each part publishes
at most once every 100 milliseconds, the combiner receives at most
20 updates per second for the account. A combiner that can apply 100
such updates per second has room for this load. The dashboard now
also waits for each part's next publication and for the second stage.
If the team forwards one update per input, the combiner may face
the same 700 updates per second as the original worker.

![Two workers handle 350 records per second each and send at most 20 updates per second in total to the combiner.](https://stream-processing-systems.github.io/operations/diagrams/partial-totals-by-key.svg)

This split works for a total because summing the parts gives the same
answer as summing the original contributions. A decision that depends
on the previous decision may still need a single ordered history.
In particular, the
[strict allowance](https://stream-processing-systems.github.io/serving/acting-on-a-streaming-result.md) still
needs a coordinated reservation against the account's balance.
Independent parts of the reporting sum cannot each spend the same
remaining credit.

## Measure during the move and after it

Changing the distribution may involve moving state or building new
partial totals from the log. While that work runs, live records can
keep arriving. More workers can also send more writes to the same
destination. Check throughput, backlog, and write latency under the
new load, including while the workers restore state.

After the change, the team sees the busy task catch up. An account
owner can still see an older value if the table or the read path
falls behind. The team's next check has to follow a completed record
farther than the worker that handled it.

## What to remember

- Locate the limiting task or shared stage before increasing the number of workers.
- For a hot key, split the calculation only when the pieces can be combined to preserve the required result.
- Include the cost of moving state and publishing results when you measure the gain.

## References

[^1]: [Apache Kafka 4.4, Stream Partitions and Tasks](https://kafka.apache.org/44/streams/architecture/#stream-partitions-and-tasks).
