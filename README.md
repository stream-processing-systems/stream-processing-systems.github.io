# Stream Processing

An open course on how stream processing systems are organized and how they work.

Follow events from their source to a continuously updated result. Learn why time, state, and recovery matter, how Kafka fits into the system, and what happens when events arrive late or twice.

**[Start learning](https://stream-processing-systems.github.io/introduction/why-stream-processing/)**

## Who is this for?

Backend developers, data engineers, and software engineers who want to understand the principles behind stream processing systems. The course introduces the concepts as they become useful; prior experience with a stream processing framework is not required.

## How is the course different?

The focus is on concepts and architectural trade-offs. Connected examples follow grocery deliveries, AI service usage, and charging station availability as new problems arise. You'll see why a mechanism is needed, how it works, and what its limits are before exploring framework-specific APIs.

## Course outline

The course has 38 articles in 11 sections. Each link opens the first article in its section.

- [Introduction](https://stream-processing-systems.github.io/introduction/why-stream-processing/): when to process data as it arrives, periodically, or on demand.
- [Fundamentals](https://stream-processing-systems.github.io/fundamentals/what-does-an-event-tell-us/): events, sources and sinks, transformations, state, and grouping by key.
- [Time and windows](https://stream-processing-systems.github.io/time/event-time-and-processing-time/): event time, processing time, window types, watermarks, and late data.
- [Duplicates, loss, and recovery](https://stream-processing-systems.github.io/reliability/when-an-event-arrives-twice-or-never/): delivery guarantees, checkpoints, consistent recovery, and external effects.
- [Distributed processing and the log](https://stream-processing-systems.github.io/distribution/a-queue-or-a-log/): queues and logs, partitions, Kafka, replay, retention, and change data capture.
- [Streams, tables, and joins](https://stream-processing-systems.github.io/tables/from-changes-to-a-current-table/): materialized views, changing reference data, stream joins, and streaming SQL.
- [Implementations and comparison](https://stream-processing-systems.github.io/implementations/comparing-stream-processing-implementations/): Kafka Streams, Flink, and Spark Structured Streaming.
- [Event contracts and changes](https://stream-processing-systems.github.io/contracts/event-contracts/): event contracts, schema compatibility, and records that cannot be processed.
- [Using the results](https://stream-processing-systems.github.io/serving/reading-a-live-result/): reading live results and acting on them.
- [Operating a stream processing system](https://stream-processing-systems.github.io/operations/when-the-stream-outruns-the-processor/): overload, skew, observability, and recovery.

- [The complete streaming system](https://stream-processing-systems.github.io/whole-system/following-one-system-from-event-to-result/) — how a usage record moves through pricing, the dashboard, recovery, and a warning.

## Errors and questions

[Open an issue](https://github.com/stream-processing-systems/stream-processing-systems.github.io/issues/new/choose) to report an error or ask a question. For an error, include the article link and the passage or behavior you think needs fixing.

See [Contributing](CONTRIBUTING.md) for correction and topic suggestion guidelines.

## License

© 2026 Grig Alex. The text of the course articles is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). You may share and adapt it for noncommercial purposes if you credit Grig Alex, link to the license, indicate changes, and share adaptations under the same license. See [LICENSE](LICENSE) for the full terms.

The site uses open-source software, including Astro, Starlight, and Pagefind, under their own licenses.
