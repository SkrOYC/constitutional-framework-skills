# ML/Data

Use this guidance when data selection, transformation, or machine learning (ML) affects the result. Identify who supplies the data, who acts on the output, and who can correct a record or review a prediction.

## Define what the consumer needs

For historical replay, establish whether the consumer needs the original decision or a corrected history. A correction might describe an [earlier event](https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf) but arrive after the decision. Define the cutoff, eligible records, and acceptable differences on replay. A fixed snapshot needs no live freshness target. If the job has a deadline, measure time to completion.

For a live decision, ask how [stale inputs or models affect quality](https://developers.google.com/machine-learning/guides/rules-of-ml). When timeliness matters, measure input age at use separately from request latency. A fast response can use stale data. Define the affected population, acceptable error, and what the consumer gets if data expires.

## Trace inputs to outputs

For a pipeline with acyclic dependencies, use a `dag` view to trace [data provenance and versions](https://www.w3.org/TR/2017/REC-dwbp-20170131/). Show who validates inputs, applies corrections, and publishes results. If a job can resume, identify the checkpoint and which outputs consumers can already see. Decide how to reject or isolate invalid records without silently changing totals.

For data exchange, point to the schema that producers and consumers use. Include units, missing values, record identity, and the meanings of timestamps. For reusable datasets, document collection and use restrictions in a [datasheet](https://www.microsoft.com/en-us/research/publication/datasheets-for-datasets/) or equivalent. For a shipped model, pair its input and output contract with a [model card](https://research.google/pubs/model-cards-for-model-reporting/) or equivalent covering intended use, evaluation, and limits.

## Verify the affected path

If several consumers need a shared pipeline, establish any missing steps with a small versioned sample. Use a `contract_test` to check that a valid record reaches the consumer and a malformed one follows the agreed failure path. A small sample alone can't establish model quality.

For replay, record the input snapshot, cutoff, transformation revision, any model version, and expected output. If [retries can repeat writes](https://docs.cloud.google.com/dataflow/docs/concepts/exactly-once), interrupt publication in a test run and resume. Compare published records and totals with an uninterrupted run. Check that a late correction affects only the intended history.

For a statistical quality target, use `stat_threshold` with the product metric, baseline, and threshold. To verify a count for the entire population, check all eligible records without splitting the data.

To test generalization to unseen examples, use representative [held-out data](https://developers.google.com/machine-learning/crash-course/overfitting/dividing-datasets). Keep test examples out of training and tuning. For forecasts, evaluate later observations using only inputs available at prediction time. Report sample sizes and [uncertainty](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf) for groups where errors have different consequences.

If live recommendations use a trained model, compare [training and serving inputs](https://developers.google.com/machine-learning/crash-course/production-ml-systems/monitoring) for the same example.

Use a `benchmark` under representative load for timing promises. If a late input should trigger a fallback during live operation, simulate the delay and verify both the agreed fallback and recovery. Offline scores alone can't establish live response times.
