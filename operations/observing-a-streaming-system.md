# Observing a streaming system

> Trace a missing update from its producer to the reader and tell what lag, freshness, and checkpoint measurements cover.

Source: https://stream-processing-systems.github.io/operations/observing-a-streaming-system/

The owner of `acme` opens the usage dashboard and reports a
missing request. The page loads quickly, and the processor is
reading near the end of the log. Between them, a database keeps the
current usage rows and a web service reads them through a cache.

The team knows the missing request's usage record should have ID
`u-104`. Did the record reach the log, did the processor include it,
and did the owner see the result? **Observability** is the ability to
infer what the system is doing from the evidence it exposes. Here,
that means following one record across those boundaries.

## Trace the missing update

The missing usage is the symptom. A slow write or an old cache entry
could explain it. Starting with the symptom lets the team choose a
check that can distinguish those causes.[^1]

| Boundary | What the team checks | What it finds |
| --- | --- | --- |
| Producer to log | Look for the accepted record by ID. | The log contains `u-104`. |
| Log to processor | Trace the accepted record to a computed revision. | Revision 17 incorporates `u-104`. |
| Processor to stored result | Read the account row directly. | The table has revision 17. |
| Stored result to dashboard | Look at the revision returned to the page and try a read that bypasses the cache. | The cache returns revision 16. The uncached read returns revision 17. |

The team can investigate why that cache entry stayed valid after
the table changed. Replaying the log would leave the cache problem
in place. For a different missing record, the first failed check
might be much earlier. If a producer loses its connection before
publishing, a perfectly current table can still omit its records.

## Read lag at a named boundary

**Lag** is a distance behind a reference point. For an offset measure,
the team might compare the end of a partition available to the reader
with the consumer's last committed position. Suppose offset 1,200
is just past the readable range. The reader can get records with
lower offsets.[^2] From the committed next offset of 1,000 to that
limit is a distance of 200 positions. With gaps in those offsets,
fewer than 200 records may be readable. To estimate how long the
remaining work will take, the team also needs its processing rate.

The next fetch position might be 1,180, only 20 positions from the
readable end. The consumer has fetched nearly all the available records,
but some may still be waiting to be processed.

![The next fetch position, 1,180, is close to the readable end at 1,200. The committed next offset is 1,000.](https://stream-processing-systems.github.io/operations/diagrams/lag-by-offset.svg)

Even if a committed position reflects completed computation, check
whether it also covers writes to the table. Measure per partition
as well as across the job. An average can hide the partition
that contains a [hot key](https://stream-processing-systems.github.io/operations/scaling-a-skewed-workload.md) whose result
has stopped advancing.

To measure time, choose the start and end of the path. The earlier
[seven-second trace](https://stream-processing-systems.github.io/serving/reading-a-live-result.md) measured from
request completion to display for one record. A database write time
alone can show a recent update to a row even while an earlier usage
record is still missing. A source expected to report regularly can
send a **heartbeat**, a periodic indication that it is reachable.
If no heartbeat arrives when one is due, the team checks the
connection even if the consumer is caught up. A heartbeat can tell
the team the source is reachable. To learn whether a usage record
got through, look for its ID.

## Check the calculation and the recovery point

When the processor and the dashboard show the same revision, the team
can still ask whether that revision is correct. Recompute a sample
account total independently over the same accepted input positions
and the same tariff policy. Comparing the estimate with a report on
a different set of records can produce a difference even if both
calculations are correct.

Check the recovery path separately. A job can publish fresh results
while its most recent [completed checkpoint](https://stream-processing-systems.github.io/reliability/recovering-a-consistent-computation.md)
is getting old. If the job stops, it has more input to read again.
In Flink, check when the last checkpoint completed, how long it took,
and which attempts failed. Those observations answer a different
question from how frequently the job starts a checkpoint.[^3]

Suppose the service promises to show usage within 30 seconds of
request completion. Start a timer at the source when a test request
of known cost finishes. If its contribution is still missing from
the test account's page at 30 seconds, the check reports a missed
deadline. When the contribution appears, the check records how long
it took. An alert about an aging checkpoint gives the team time to
check whether the input needed to recover is still retained, even
while the dashboard appears current.

## What to remember

- Trace a missing record through acceptance, computation, storage, and reading to find where its result stopped advancing.
- Name the endpoints and units of a lag or freshness measure. Use source evidence to detect gaps before the log.
- Check the answer against the same inputs and measure recoverability separately.

## References

[^1]: [Google SRE, Symptoms Versus Causes](https://sre.google/sre-book/monitoring-distributed-systems/#symptoms-versus-causes).
[^2]: [Apache Kafka 4.4, KafkaConsumer.endOffsets](https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html#endOffsets(java.util.Collection)).
[^3]: [Apache Flink 2.1, Monitoring Checkpointing](https://nightlies.apache.org/flink/flink-docs-release-2.1/docs/ops/monitoring/checkpoint_monitoring/#history-tab).
