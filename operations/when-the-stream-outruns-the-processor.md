# When the stream outruns the processor

> Explain why unfinished work grows, where it waits, and which changes let a streaming system catch up.

Source: https://stream-processing-systems.github.io/operations/when-the-stream-outruns-the-processor/

A spike in requests hits our AI assistant. As requests finish, the
service appends 150 usage records per second to a log. The processor
gets only 100 per second all the way to the [usage dashboard's table](https://stream-processing-systems.github.io/serving/reading-a-live-result.md).
The dashboard still opens quickly, but the total shown there falls
farther behind completed requests.

The team can see the table receiving updates. Why is the dashboard
falling behind while the processor keeps working, and where can the
unfinished records wait?

## Count the work that remains

The 100 records completed per second are the path's **throughput**.
The **backlog** is work the path has received and still needs to finish.
Here we count from appending a record to incorporating it in the stored
result. A record the processor has already read can still be part of
that backlog.

Start with no unfinished records and assume both rates stay steady.
Every second adds 50 records to the backlog. After one minute, 3,000
are waiting or still being processed. If the system had only enough
space for 2,000 unfinished records, it would fill after 40 seconds.
From that point, the extra work needs somewhere else to wait or a
policy for refusing new work.

The example treats records as equally expensive. A tariff lookup that
starts taking longer can reduce throughput even at the same input
rate. When the backlog grows, the team checks both the rate of arrivals
and what each record now costs to handle.[^1]

## Follow backpressure to the waiting work

Suppose the table's database is accepting writes more slowly than
before. The processor's writer waits for space to send the next update.
Its output buffer fills. The stages supplying that buffer slow down
in turn, until the processor reads fewer records from the log. This
feedback is **backpressure**. A source task can report pressure because
a downstream stage is slow.[^2]

The producers append to the log independently of the processor. They
can keep appending while the processor reads less, so unread records
accumulate in the log. Bounded buffers protect worker memory. How long
the records remain available depends on the log's
[retention policy](https://stream-processing-systems.github.io/distribution/how-long-does-kafka-keep-history.md).
Without a durable log, the team would need to check whether the sender
can wait or has another place to store records before they are lost.

![A slow database backs up writes and slows reads. Producers continue to append to the log.](https://stream-processing-systems.github.io/operations/diagrams/where-backpressure-builds.svg)

## Change the rates or make time to drain the backlog

Suppose the spike lasts one minute, leaving 3,000 unfinished records.
Afterward, 80 records arrive each second. If the path can complete 100,
the backlog shrinks by 20 per second and takes another 150 seconds to
drain. At 100 arrivals per second it would stay at 3,000. The team
needs spare capacity after the spike as well as space during it.

| Response | When it helps | What to check |
| --- | --- | --- |
| Keep the burst in a durable log | Later throughput exceeds arrivals | Will the log keep the waiting records until they can be read? |
| Speed up the slow stage | A stage keeps throughput below arrivals | Does the whole path now complete more records per second? |
| Do less work per record | Some work can be combined or skipped safely | Does the stored result still mean what readers expect? |
| Limit new requests | The service can decide which work to admit | Will callers delay and limit retries when refused? |

For the slow database, the team can try batching compatible writes
and measure the gain. The dashboard stores a
[replacement value](https://stream-processing-systems.github.io/tables/from-changes-to-a-current-table.md).
If several revisions for an account are ready to write, it can publish
the latest one when readers only need the current total. That revision
must already include all the relevant contributions. Throwing away an
individual usage record on the way into the calculation would leave its
tokens out of the total. The warning rule still needs to see the
updates on which its threshold decision depends.

If the service limits new work, it can refuse requests before they run.
It still has to account for requests that have already finished.
Immediate retries can add to the traffic while capacity is already
strained.[^3] When a database batch improves write throughput but the
backlog keeps growing on one worker, the team has another limit to
investigate. Work on that worker may be harder to share than the total
input rate suggests.

## What to remember

- The backlog grows by the difference between arrivals and completions at the boundary you measure.
- Follow backpressure downstream to investigate the slowdown and upstream to see where work waits.
- Check that the system can retain and drain waiting work. Any reduction in work must preserve the result readers need.

## References

[^1]: [Google SRE, The Pitfalls of "Queries per Second"](https://sre.google/sre-book/handling-overload/#the-pitfalls-of-queries-per-second).
[^2]: [Apache Flink 2.1, Monitoring Back Pressure](https://nightlies.apache.org/flink/flink-docs-release-2.1/docs/ops/monitoring/back_pressure/#back-pressure).
[^3]: [Google SRE, Deciding to Retry](https://sre.google/sre-book/handling-overload/#deciding-to-retry).
