# Dataset and artifact contract

Use stable IDs, UTC timestamps and explicit units. Store working captures under [raw/](raw/) and publish sanitized inputs and derived outputs under [release/](release/), or link to a versioned archive when files exceed practical repository size. Preserve the mapping from published rows to the source run and analysis revision.

| Artifact | Grain and planned fields |
| --- | --- |
| Run manifest | One row per trial. Run ID, block ID, split, profile ID, trace and runner revisions, seed/order, architecture, region, instance type or task/function sizing, image digests, ingress, app and Terraform revisions, warmup/start/end timestamps, exclusion status and reason. |
| Client observations | One row per started request. Run ID, logical request ID, relative start time, duration in ms, status, correctness result and error class. Keep the driver schedule and counts for starts or drops that never reached the service. |
| Window summaries | One row per run and aligned interval. Scheduled and started requests, generator drops, successes, failures, goodput per second, successful-response p50 and p95, cardinality and SLO status. Keep demand and request counts even where p95 is unavailable. |
| Resource usage and rate card | Record billable service, meter, region, start/end time or quantity, charging unit, USD price per unit, effective or retrieval date, source URL and allocation rule. Distinguish account-billed entries from reconstructed dollar estimates. |
| Readiness observations | One row per probe trial. Destination, initial state, operation timestamp, first healthy response timestamp, polling interval, timeout/failure, platform metadata and applicable overlap usage. |
| Replay outputs | One row per policy, paired trace and decision window. Previous/selected architecture, planned action, decision reason, readiness state, forecast, outcome values, modeled transition costs, SLO status and evidence or scenario ID. |

Keep missing, zero, and inapplicable values distinct. Record how request durations were aggregated, whether telemetry was sampled, and where benchmark or price information came from. Use service-specific utilization measures. Retain credentials, endpoints, account IDs, CloudWatch exports containing identifiers, and Terraform state privately. Release a dictionary, file checksums, license choice, and exact regeneration commands with the dataset.
