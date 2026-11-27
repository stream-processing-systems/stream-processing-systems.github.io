# Schema evolution and compatibility

> Check who can read old and new records, and whether the results keep their meaning.

Source: https://stream-processing-systems.github.io/contracts/schema-evolution-and-compatibility/

The team publishing [charger readings](https://stream-processing-systems.github.io/contracts/event-contracts.md) wants to add
`firmware_version` so the report can group power readings by firmware. The
map still needs the same information about periods of use. The report's new
code will also reread last month's log, when the feed did not send a firmware
version.

The map, the report, and the feed can be updated on different days.
**Schema evolution** is how the record structure changes over time.
**Compatibility** tells us which versions of the records and readers can
work together. Which combinations does the team need to check before it
changes the feed?

## Two directions of compatibility

The new report must read old records from the log. If the feed changes
before the map is updated, the old map must also be able to read new records.

| Written record | Reader | What to check |
| --- | --- | --- |
| Old | New | Backward compatibility. Can the report read a record that has no `firmware_version`? |
| New | Old | Forward compatibility. Can the old map read a record that includes `firmware_version`? |
| New | New | Do the feed and the new report agree on how to use the new field? |

The old map can ignore the new field if its decoder allows extra fields and
its calculation needs only the original fields. A reader that rejects extra
fields needs an update before it can accept the new records.

## Defaults for old records

Apache Avro is a data format that defines how to read records when the
writer and reader use different schemas. When their record schemas match,
Avro ignores fields that appear only in the writer's schema. For a field
that appears only in the reader's schema, Avro uses the reader's default
value. Reading fails if that field has no default.[^1]

The report's Avro schema can allow either a string or `null` for
`firmware_version` and set the reader default to `null`. When the report
reads a record written before the field was added, it puts that reading in
the group with unknown firmware. For a newly written record, the writer
still encodes the field. It can send `null` when it has no version to report.[^2]

Adding a value to a list can also change what an old reader accepts. Suppose
Avro schemas describe charger status as an **enum**, a fixed set of names.
The feed adds `paused` for a connected car that has temporarily stopped
drawing power. The updated map counts the charger as occupied during the
pause, and the history shows that charging paused.

Under the Avro specification, the old reader uses the enum's default value
for `paused` if it has one. That default must already be a member of the
old enum. With no default, reading `paused` fails.[^1] With a default of
`unknown`, the map can show that availability is unknown.

## Changes that pass a schema check

Suppose a producer update puts `2.2` into `power_w` because it now measures
power in kilowatts. Both Avro schemas give `power_w` the type `double`,
which accepts fractional values. The new value passes the type check.
The old report displays 2.2 watts when the intended value is 2,200 watts.

The producer can convert its measurement to watts before publishing it.
If it needs to publish kilowatts directly, it can introduce a distinct field
such as `power_kw` and keep writing `power_w` while old readers need it.
A test that feeds in a 2.2 kW measurement and checks for 2,200 W in the
report catches the error even when both schemas accept the number.

## Rollout and replay

The team can first deploy readers that handle records both with and without
`firmware_version`, then publish the new field. If some readers stay on
the old version, the team also checks that they accept the new records.
A rollout order follows from which combinations will be running.

For the new status, the team tries reading a record with `paused` using
the decoder version each consumer runs. In Python Avro 1.12.0, the schema
checker can accept the old enum with a default, while the decoder still
rejects the record containing `paused`.[^3][^4]

A new reader may encounter several schema versions during
[replay](https://stream-processing-systems.github.io/distribution/consumer-groups-and-replay-in-kafka.md). The team
keeps the writer schemas needed to decode retained records. It tests a
sample from each retained version, checking both decoding and the report
it produces. That includes readings without a firmware version and any
older statuses that the live feed no longer sends.

If a producer sends `paused` while an old map reader still rejects it, one
record can hold up the readings behind it. That reader needs a policy for
what to do at the rejected record's position.

## What to remember

- Check new readers against old records and old readers against new records whenever those combinations can occur.
- Choose reader defaults that preserve what is known about old records.
- Test decoding and the result with the deployed reader and the records it can encounter during rollout and replay.

## References

[^1]: [Apache Avro 1.12.0, Schema Resolution](https://avro.apache.org/docs/1.12.0/specification/#schema-resolution).
[^2]: [Apache Avro 1.12.0, Records](https://avro.apache.org/docs/1.12.0/specification/#records).
[^3]: [Apache Avro 1.12.0, compatibility checker for Python enums](https://github.com/apache/avro/blob/release-1.12.0/lang/py/avro/compatibility.py#L331-L345).
[^4]: [Apache Avro 1.12.0, Python enum decoder](https://github.com/apache/avro/blob/release-1.12.0/lang/py/avro/io.py#L689-L705).
