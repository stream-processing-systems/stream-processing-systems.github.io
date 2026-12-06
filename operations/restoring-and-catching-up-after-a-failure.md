# Restoring and catching up after a failure

> Choose a recoverable starting point, estimate when the backlog can drain, and publish a rebuilt result safely.

Source: https://stream-processing-systems.github.io/operations/restoring-and-catching-up-after-a-failure/

The usage processor stops updating the dashboard. Requests keep
finishing, and their records still reach the log. The team can start
another worker from the last completed checkpoint. By the time it is
ready to read, 12,000 records are waiting beyond the saved progress.

The dashboard can show the last stored total while the worker catches
up. The team needs to know whether the checkpoint and the log can
supply a complete continuation, and whether retrying work will send
any warning twice.

## Find a usable starting point

To **restore**, load the [saved state and its matching input positions](https://stream-processing-systems.github.io/reliability/recovering-a-consistent-computation.md).
To **replay**, read retained input again from an earlier position.
After a restore, replay brings the saved computation forward. A
**rebuild** starts the calculation afresh from the input it needs,
for example to produce a report under a corrected tariff rule.

Check that the replacement can interpret the state and continue
the same calculation. State may contain account totals computed under
a particular rule and historical tariff data. Changing the rule
midway can combine incompatible results. A code change can also
change how saved state maps to the job. For example, Flink uses
operator IDs to match state when resuming from a savepoint, a snapshot
that operators can take for maintenance. Automatically generated IDs
can change when the program structure changes.[^1]

Next, check the earliest readable position in each required
partition. Suppose the saved total is 100 and the next two records
should add 40 and 60. If the log has removed the 40 and the reader
starts at the earliest remaining record, it reaches 160 instead of
200. Report the gap and look for the required range in an archive or
another authoritative source. If the team cannot repair it, the
dashboard needs to identify the result as incomplete.

## Control who can write and what can repeat

The first worker may have lost its connection while it was still
running. If it returns after the replacement has taken over,
the destination must be able to reject its writes. One approach is
**fencing**. A coordinator gives the new owner a newer number, and
the destination accepts writes only from the owner recorded as active.
The destination checks that number as part of accepting the write.

The restored worker may repeat an input whose result already reached
the table. The table's [revision check](https://stream-processing-systems.github.io/serving/reading-a-live-result.md)
can protect the row from an older replacement. A warning also needs
its own [stable identity and retry policy](https://stream-processing-systems.github.io/serving/acting-on-a-streaming-result.md).
During replay, the account, allowance period, and threshold give the
same request key. If the outbox already holds that request, the
service uses the existing entry. If delivery succeeded but its
acknowledgment was lost, the sender can retry that request.
The receiving service can suppress the repeat while it remembers
the delivery key.

## Check whether recovery has time to finish

At the moment the replacement starts reading, 12,000 records are
waiting. The restored path, including the output writes, can complete
300 records per second. Another 100 per second arrive. Assuming
steady rates and similar records, that leaves 200 per second to drain
the backlog. The estimate is 12,000 ÷ 200, or 60 seconds from the start
of reading. At a completion rate of 100 per second, the job would
stay 12,000 records behind.

That minute estimates when the worker catches the live input.
Each required range must still be readable when the worker reaches
it. If the worker fails again, the input after the latest usable
checkpoint must still be available for another attempt. Kafka's
delete policy can remove old segments according to time and size
limits, regardless of the reader's position.[^2] If the needed
history is about to expire, the team needs to preserve it while it
is still readable or have another verified copy to read from.

As the worker runs, compare actual progress with the estimate.
A shrinking backlog says the worker is catching up. Use the checks
for [visible freshness and recovery](https://stream-processing-systems.github.io/operations/observing-a-streaming-system.md)
to verify that stored revisions reach the dashboard and that the
job has a recent completed checkpoint.

## Switch readers to a rebuilt result

Later, the team changes its tariff calculation and rebuilds the
dashboard from historical input. The rebuild writes to a separate
table. A separate warning processor keeps reading new usage and
requesting warnings under the live policy, including while both
dashboard copies are paused. The rebuild only updates its own table.

For a small example, both versions read one ordered partition. The
team chooses position 24 ahead of both versions. Each writes all
results through 24 and pauses there. Producers keep appending to the
log.

![Both copies stop at position 24 for comparison. After the switch, the rebuilt copy resumes at position 25.](https://stream-processing-systems.github.io/operations/diagrams/rebuild-handoff-position.svg)

The current copy keeps serving while the team compares the two
rows through position 24. The changes should match the corrected tariff
for that input. Once the check passes, the service points reads at the
new copy and the rebuilt computation resumes at 25. Any delayed writes
for the old table still go to that table.

The service reads the value and its metadata from the same copy
and includes the copy ID in the cache key. After the switch, the
page [accepts updates for the newly active copy](https://stream-processing-systems.github.io/serving/reading-a-live-result.md#measure-when-an-event-becomes-visible)
and compares revisions within that copy.

If the check fails, the old copy stays active and its worker resumes
at 25. While both writers wait, the result stays at 24 and later
input waits in the log. With several partitions, record the last
position included in both copies for each partition and resume
with the first record after it.

## What to remember

- Restore a compatible state and input position together. Stop and account for gaps in the required history.
- Fence obsolete writers and preserve the identities used to recognize repeated external effects.
- Estimate catch-up from spare throughput and verify that history, checkpoints, and visible results support the recovery.
- Rebuild in a separate copy and compare at the same input boundary before switching readers.

## References

[^1]: [Apache Flink 2.1, Assigning Operator IDs](https://nightlies.apache.org/flink/flink-docs-release-2.1/docs/ops/state/savepoints/#assigning-operator-ids).
[^2]: [Apache Kafka 4.4, Topic Configs for retention.bytes and retention.ms](https://kafka.apache.org/44/configuration/topic-configs/#retention.bytes).
