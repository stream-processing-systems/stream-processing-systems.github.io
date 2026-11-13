# Потоковая обработка

> Курс по потоковой обработке данных.

Статьи нужно читать по порядку: каждая опирается на предыдущие. Каждая ссылка ведёт на текст статьи в Markdown. Курс ещё пишется, новые статьи добавляются в конец.

## Введение

1. [Зачем нужна потоковая обработка?](https://stream-processing-systems.github.io/ru/course/introduction/why-stream-processing.md): Когда считать ответ по запросу, по расписанию или по мере поступления каждого изменения.

## Основы

2. [Что сообщает событие?](https://stream-processing-systems.github.io/ru/course/fundamentals/what-does-an-event-tell-us.md): Что содержит полезная запись о событии и чем событие отличается от команды и текущего состояния.
3. [От событий к результату](https://stream-processing-systems.github.io/ru/course/fundamentals/from-events-to-results.md): Как источник, фильтр, преобразование и приёмник превращают поток разных событий в один результат.
4. [Когда одного события недостаточно](https://stream-processing-systems.github.io/ru/course/fundamentals/when-one-event-is-not-enough.md): Почему некоторые результаты зависят от предыдущих событий и что обработчик хранит между ними.
5. [Группировка событий по ключу](https://stream-processing-systems.github.io/ru/course/fundamentals/grouping-events-by-key.md): Как ключ разделяет память о заказах, когда события многих заказов приходят вперемешку.

## Время и окна

6. [Время события и время обработки](https://stream-processing-systems.github.io/ru/course/time/event-time-and-processing-time.md): Почему у записи два времени — когда событие произошло и когда его обработали — и как выбрать между ними.
7. [Как разложить события по временным окнам](https://stream-processing-systems.github.io/ru/course/time/putting-events-into-time-windows.md): Как обработчик разрезает бесконечный поток на периоды и ведёт отдельный результат для каждого.
8. [Скользящие и сеансовые окна](https://stream-processing-systems.github.io/ru/course/time/sliding-and-session-windows.md): Окна, которые перекрываются, окна, границы которых задают сами данные, и что с каждыми делает поздняя запись.
9. [Насколько продвинулся поток?](https://stream-processing-systems.github.io/ru/course/time/how-far-has-the-stream-progressed.md): Что водяной знак сообщает обработчику о продвижении времени события и почему это оценка.
10. [Когда результат окна готов?](https://stream-processing-systems.github.io/ru/course/time/when-is-a-window-result-ready.md): Когда окно выдаёт результаты, как долго принимает поправки и как получателю читать несколько версий одного результата.

## Повторы, потери и восстановление

11. [Когда событие приходит дважды или не приходит вовсе](https://stream-processing-systems.github.io/ru/course/reliability/when-an-event-arrives-twice-or-never.md): Почему без подтверждения отправитель повторяет запись, как обработчик узнаёт копию по ID события и почему удаление копий не вернёт потерянную запись.
12. [Что должно пережить перезапуск?](https://stream-processing-systems.github.io/ru/course/reliability/what-must-survive-a-restart.md): Что нужно потоковому обработчику, чтобы продолжить работу после перезапуска: вход, который можно прочитать снова, состояние, место, докуда он дочитал, и уже отправленные результаты.
13. [Восстановление согласованного вычисления](https://stream-processing-systems.github.io/ru/course/reliability/recovering-a-consistent-computation.md): Почему контрольная точка должна сохранять состояние и позицию чтения для одного момента, почему доверять можно только завершённой контрольной точке и на что опирается воспроизведение.
14. [Один результат — один внешний эффект?](https://stream-processing-systems.github.io/ru/course/reliability/one-result-one-external-effect.md): Почему восстановление не может отменить результат, который получила другая система, и как идемпотентные получатели, версии и транзакции помогают каждому результату подействовать один раз.

## Распределённая обработка и журнал

15. [Очередь или журнал?](https://stream-processing-systems.github.io/ru/course/distribution/a-queue-or-a-log.md): Как хранилище между производителем и потребителем позволяет каждому работать в своём темпе, как очередь раздаёт записи исполнителям и удаляет их и как журнал хранит их для всех читателей.
16. [Разделение журнала на партиции](https://stream-processing-systems.github.io/ru/course/distribution/splitting-a-log-into-partitions.md): Как журнал делят по ключу, чтобы несколько обработчиков поделили работу, какой порядок сохраняется после разделения и чего партиции сделать не могут.
17. [Топики, партиции и смещения в Kafka](https://stream-processing-systems.github.io/ru/course/distribution/topics-partitions-and-offsets-in-kafka.md): Как Kafka называет части разделённого журнала: топики, брокеры, записи с ключами и смещения, и почему смещение — адрес записи, а не идентичность события.
18. [Группы потребителей и воспроизведение в Kafka](https://stream-processing-systems.github.io/ru/course/distribution/consumer-groups-and-replay-in-kafka.md): Как Kafka делит партиции между потребителями группы и передаёт их, когда кто-то отказывает, почему зафиксированному смещению нужно подходящее состояние и как независимые группы читают одну историю и перечитывают её.
19. [Как долго Kafka хранит историю?](https://stream-processing-systems.github.io/ru/course/distribution/how-long-does-kafka-keep-history.md): Как срок хранения определяет, насколько далеко назад можно прочитать журнал, почему копии на нескольких брокерах защищают от другого сбоя и когда достаточно хранить только последнее значение каждого ключа.
20. [Захват изменений из базы данных](https://stream-processing-systems.github.io/ru/course/distribution/capturing-changes-from-a-database.md): Почему повторное чтение таблицы пропускает изменения, как захват изменений читает то, что база данных уже записывает сама, как снимок стыкуется с изменениями без разрыва и чего не говорит изменение строки.

## Потоки, таблицы и соединения

21. [От изменений к текущей таблице](https://stream-processing-systems.github.io/ru/course/tables/from-changes-to-a-current-table.md): Как вклады событий и замены строк строят разные таблицы, как журнал изменений поддерживает материализованное представление и что нужно для его восстановления.
22. [Соединение событий с меняющимися справочными данными](https://stream-processing-systems.github.io/ru/course/tables/joining-events-with-changing-reference-data.md): Как соединение добавляет тариф к событию расхода, почему текущая и историческая цены дают разные ответы и как время, история версий и прогресс входов определяют результат.
23. [Соединение двух потоков во времени](https://stream-processing-systems.github.io/ru/course/tables/joining-two-streams-in-time.md): Как ключ и временной интервал сопоставляют события двух потоков, почему любому из событий может понадобиться ожидание и когда можно сообщить об отсутствии пары.
24. [Запрос, который обновляет результат](https://stream-processing-systems.github.io/ru/course/tables/a-query-that-keeps-updating.md): Как потоковый SQL поддерживает меняющуюся таблицу результата, как вставки, замены и отзывы строк влияют на сумму и какое состояние и какие условия выдачи скрываются за запросом.
