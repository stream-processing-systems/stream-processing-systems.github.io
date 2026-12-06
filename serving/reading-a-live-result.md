# Reading a live result

> Choose how to serve a streaming result and show what its value includes and how fresh it is.

Source: https://stream-processing-systems.github.io/serving/reading-a-live-result/

The owner of the `acme` account opens our AI assistant's usage dashboard.
It shows [2,500 tokens](https://stream-processing-systems.github.io/implementations/comparing-stream-processing-implementations.md).
While the page is open, another request finishes and adds 400 tokens to
the processor's total. The owner still sees 2,500.

The processor publishes changes, the dashboard reads them through a web
service, and each step takes time. Where should the service read the
total, and what can the owner tell from the number on the screen?

## Choose where to read the result

The dashboard asks for a single account's total. The service can answer
from a table keyed by account. The processor sends changes to that table
as usage arrives, and the dashboard's service looks up a row when asked.
The same table would need to scan and compare many rows to rank accounts
by total unless we maintain an index for that ranking. To rank them by
usage in the last hour, it would also need totals for that interval.

A table maintained for queries is one kind of **serving view**. Another
option is to read the processor's state directly. Kafka Streams, for
example, can query an instance's local state. To expose the state of a
distributed application, the application also needs a network interface
and a way to find the instance that holds the requested key.[^1]

| Where the service reads | What a lookup depends on | What the team operates |
| --- | --- | --- |
| Table in a separate database | The database answers from its last saved rows. Fresh results depend on updates reaching it. | An extra write and a database whose read capacity can be managed separately. |
| Processor state | The instance serving the key and the availability of its local state. A lookup may have to wait while that state is restored. | Routing queries to instances and sharing resources between reads and processing. |

Our dashboard uses the separate table. A fast lookup there says little
about how long a new result takes to reach the table. The team measures
both delays and checks query response times with the expected number of
people reading at once.

## Keep the visible total from going backward on a retry

Before the new request finishes, the row for `acme` is revision 10
with 2,500 tokens. The processor publishes revision 11 with 2,900.
This is a [replacement value](https://stream-processing-systems.github.io/tables/from-changes-to-a-current-table.md)
for the account's row. If a retry of revision 10 arrives after revision
11, replacing the row again would restore the old total.

The table accepts a higher revision and leaves the row alone when the
same update returns. It ignores lower revisions. The comparison and the
write happen in one atomic operation. The total, revision, and details
about the input included in the calculation move together, so the
dashboard reads them from the same version of the row.

The revisions must keep their order through a restart. In this example,
updates for an account come from one ordered input. The processor uses
the [last input position included in the total](https://stream-processing-systems.github.io/reliability/one-result-one-external-effect.md)
as the revision. Replaying position 10 produces the same total at
revision 10.
A correction received at a later position gets a higher revision even
if it lowers the total.

If the team rebuilds the view with a fresh set of revisions, it can
write to a separate copy and switch readers after that copy
covers at least the input already reflected in the results readers
have seen. In-flight writes for the old copy still go to the old table.

## Measure when an event becomes visible

The 400-token request finishes at 10:08:00 UTC. Its record reaches the
input log one second later. The table stores revision 11 at 10:08:05,
and the dashboard's next refresh displays it at 10:08:07.

![The table shows 2,900 tokens two seconds before the dashboard.](https://stream-processing-systems.github.io/serving/diagrams/event-to-display.svg)

Seven seconds passed between the request finishing and the updated
total appearing on the page. Five went by before the result reached
the table. The last two include waiting for the refresh and reading and
displaying the row. The time it takes the web service to answer the
refresh request measures only one part of that delay.

The dashboard can **pull** the row by asking for it at intervals. If
updates are infrequent, many of those reads return the same revision.
The service can also **push** updates to subscribed pages as they arrive.
After a disconnect, the page waits for the service to confirm its new
subscription before it fetches the current row. An update made during
the fetch can now reach the page through the subscription. The page
keeps the highest revision it receives from either path for the active
copy. The service identifies the copy in the row and in each update.
When the active copy changes, the page uses the same subscribe-then-read
sequence for the new copy and discards late messages from the old one.

## Show what the total includes

"Updated at 10:08:05" tells the owner when the row was written. Suppose
a producer loses its connection just after that write. The consumer can
reach the end of the log even though the producer still has usage
records to send. The time of the latest event in the row also leaves
open whether an earlier event is missing. On the
[charger map](https://stream-processing-systems.github.io/contracts/when-a-record-cannot-be-processed.md), a recent
reading could likewise sit alongside a gap in the history.

The dashboard labels the number "Usage recorded so far" and shows when
the row was written. It can add "Input delayed" when the service detects
a problem, for example when it stops receiving a periodic signal from an
expected producer. The service tracks that signal separately from updates
to the total. A quiet account may keep the same total all afternoon
while its sources keep reporting that they are available.

For an hourly report, the service can also show whether it still
accepts late records for that hour under its
[late-data policy](https://stream-processing-systems.github.io/time/when-is-a-window-result-ready.md). A closed
hour has reached the cutoff set by that policy. If the team later makes
a repair, it can publish a new revision and mark the report as corrected.

The owner can use the dashboard to see how quickly usage is growing.
If the service sends a warning or decides whether to accept a new
request from the same figures, a delay can change what it does.

## What to remember

- Choose where to serve a result according to the reader's query and what should happen during a processing outage.
- Store replacement values and their input details together. Use a revision to keep old retries from overwriting newer results.
- Track time from event to display as well as query response time. Show known input gaps alongside the total.

## References

[^1]: [Apache Kafka 4.4, Interactive Queries](https://kafka.apache.org/44/streams/developer-guide/interactive-queries/#querying-remote-state-stores-for-the-entire-app).
