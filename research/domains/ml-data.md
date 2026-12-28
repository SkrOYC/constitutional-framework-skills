# Research for ML/Data

Checked all sources on 2026-12-28 for the [ML/Data reference](../../skills/domain-expertise/references/ml-data.md). The stage defaults combined historical processing, model evaluation, and live serving. Each has a different consumer and failure condition. The recommendations apply separately, including in systems that combine all three.

## Historical records and replay

The [W3C Data on the Web Best Practices](https://www.w3.org/TR/2017/REC-dwbp-20170131/) recommendation of 2017-01-31 covers structure, licensing, provenance, quality, and version history in practices 3 through 8. A producer can change a dataset without changing its field names. Identify the version and record meanings that the consumer used. An internal pipeline can use the same information without publishing data on the web or adopting a particular metadata format.

Akidau et al. distinguish event time from processing time in [The Dataflow Model](https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf), *Proceedings of the VLDB Endowment*, volume 8, 2015, pages 1792–1803. Later arrivals can change an aggregate. Ask which information was available at the decision cutoff. For example, a correction received Friday can change a revised Monday total but can't explain Monday's original decision. A closed snapshot can establish the relevant inputs without continuous processing or a freshness target.

[Exactly-once in Dataflow](https://docs.cloud.google.com/dataflow/docs/concepts/exactly-once), updated 2026-12-10, distinguishes committed results from external side effects. A retry can repeat an external write even if the processing stage removes duplicates. Where repeat writes matter, compare published records after a restart with a known uninterrupted result. Verify each destination's guarantees separately. [Best practices for large batch pipelines](https://docs.cloud.google.com/dataflow/docs/guides/large-pipeline-best-practices), also updated 2026-12-10, describes saving expensive intermediate results. A low-cost full rerun can make checkpoints unnecessary.

## Dataset and model contracts

Gebru et al. propose [Datasheets for Datasets](https://www.microsoft.com/en-us/research/publication/datasheets-for-datasets/) in *Communications of the ACM*, volume 64, issue 12, December 2021. Documenting composition, collection, and recommended uses helps a downstream reviewer assess whether a dataset fits the intended population. Check actual use restrictions with the data owner. A datasheet can't grant permission or validate an incoming record.

Mitchell et al. propose [Model Cards for Model Reporting](https://research.google/pubs/model-cards-for-model-reporting/) in their 2019 paper. Results under different conditions help consumers identify limitations that an aggregate score can hide. Document a released model's intended use, evaluation procedure, and relevant group results. Reuse equivalent documentation where available. Use the project's schema for machine-readable inputs and outputs. A data transformation alone needs no model card.

## Quality and timing evidence

Zinkevich's [Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml), updated 2025-08-25, separates pipeline checks from prediction quality in rules 4 and 5. Rules 8, 10, 31, 33, and 37 address stale data, changing features, time order, and differences between training and serving. A small run can reveal broken connections. Estimate quality separately on representative inputs. When users rely on recent information, measure age at the decision point. When users wait for a result, time the request through delivery. The guide sets no common deadline.

Google's [Datasets guide](https://developers.google.com/machine-learning/crash-course/overfitting/dividing-datasets), updated 2025-12-03, explains how tuning on evaluation data or duplicating training examples can inflate scores. Its [pipeline monitoring guide](https://developers.google.com/machine-learning/crash-course/production-ml-systems/monitoring), updated 2025-10-16, describes unavailable prediction inputs and inconsistent transformations. Reserve examples for final evaluation and reproduce the information available at prediction time. Match the split to the claim. Use chronological evaluation for forecasts without imposing that split on unrelated classification tasks.

The [NIST AI Risk Management Framework](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf), version 1.0, January 2023, discusses uncertainty and comparisons in section 5.3. Measures 2.1 through 2.5 cover test details, deployment conditions, monitoring, and limits on generalization. Report sample size and uncertainty where variation can change the decision. The framework is voluntary. Product requirements determine the metric and threshold, and a historical score covers only the population and conditions tested.
