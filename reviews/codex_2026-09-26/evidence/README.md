# Материалы проверки

[← Оглавление ревью](../REVIEW.md) · [Метод и версии](../01-verification.md)

Запуски от 26.09.2026. JSON и stdout перенесены без изменения содержания. Снимки YAML получены из `knowledge @ 8ccf60c6bafe0e89e02a4779b73ac6025d71b89f` и сгруппированы по вики в `source/knowledge/`; точные исходные пути приведены в тексте ревью. Файлы с пробелами в имени открываются по ссылкам.

## master

- [Corpus JSON](master/probe_corpus.report.json) · [stdout](master/corpus.stdout.txt).
- [Pipeline JSON](master/probe_pipeline.report.json) · [stdout](master/pipeline.stdout.txt).
- [SAT stdout](master/sat.stdout.txt).

## knowledge

- [Corpus JSON](knowledge/probe_corpus.report.json) · [stdout](knowledge/corpus.stdout.txt).
- [Pipeline JSON](knowledge/probe_pipeline.report.json) · [stdout](knowledge/pipeline.stdout.txt).
- [SAT stdout](knowledge/sat.stdout.txt).

Количество срабатываний не равно количеству подтверждённых предметных ошибок. Границы интерпретации — в [результатах проверки](../01-verification.md).

## Снимки источников

- [Геометрический пример I.47](source/knowledge/euclidean_geometry/004-i47-pythagorean.yaml).
- [Отношения геометрии](source/knowledge/euclidean_geometry/extra_relations_schema.yaml).
- [Отношения событий жизни](source/knowledge/personal_life_management/extra_relations_schema.yaml).
- [Конфигурация геометрии](source/knowledge/euclidean_geometry/wiki_config.yaml) и [mathematical object](<source/knowledge/mathematics/mathematical object.yaml>) — для разбора межвики-ссылки.

[SHA-256 файлов доказательств](SHA256SUMS.txt) позволяет сверить копию пакета. Хеши относятся к JSON, stdout и снимкам исходников, не к редакционному тексту ревью.
