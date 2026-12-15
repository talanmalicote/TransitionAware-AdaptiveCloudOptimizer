# AWS benchmark protocol

The [experiment configuration](experiment-plan.json) contains pilot defaults. Freeze a reviewed copy with the final region, resource sizes, SLO, rate cap, trace schedule, and exclusion rules before collecting evaluation data. Record changes with dates and reasons.

## Local k6 check

Run these commands in PowerShell from the repository root with Docker Desktop running in Linux mode. Use a free container name `cloud-benchmark`. The API runs on an isolated network and k6 joins it to send `POST /benchmark` to port 8000 over loopback.

```powershell
docker build --platform linux/amd64 -t cloud-benchmark:v1 ./app
docker run --detach --rm --name cloud-benchmark --network none cloud-benchmark:v1
docker logs cloud-benchmark
```

Once Uvicorn reports that startup is complete, run [local.js](local.js) for one decision window. Change `LEVEL=low` to `LEVEL=medium` or `LEVEL=high` to try another rate from the experiment configuration.

```powershell
docker run --rm --network container:cloud-benchmark --mount "type=bind,source=${PWD}\benchmarks,target=/benchmarks,readonly" grafana/k6:1.6.0 run -e LEVEL=low --quiet --no-usage-report /benchmarks/local.js
```

Check `benchmark_failures` for HTTP errors and incorrect results, `successful_latency` for the p95 of correct responses, and `dropped_iterations` for requests k6 could not start. The script uses the draft service targets and requires zero dropped iterations. The client and service share one host, so use this check to validate the benchmark before collecting AWS data.

Stop the temporary API container after the last run.

```powershell
docker stop cloud-benchmark
```

## Run the four local profiles

From the repository root in PowerShell, use the image built in the local check above. Start a temporary API with a separate name. Wait until the logs show Uvicorn running.

```powershell
docker run --detach --rm --name cloud-profiles --network none cloud-benchmark:v1
docker logs cloud-profiles
```

Paste this function into the same terminal. Each call runs [profiles.js](profiles.js) with k6 in the API container's network namespace. Docker mounts the benchmark code read-only and saves timestamped CSV files under `data/local/`.

```powershell
function Invoke-CloudProfile([string]$Name, [switch]$Full) {
    $quick = if ($Full) { '0' } else { '1' }
    docker run --rm --network container:cloud-profiles `
        -v "${PWD}\benchmarks:/benchmarks:ro" `
        -v "${PWD}\data\local:/results" `
        grafana/k6:1.6.0 run --quiet --no-usage-report `
        -e "PROFILE=$Name" -e "QUICK=$quick" /benchmarks/profiles.js
    if ($LASTEXITCODE -ne 0) { throw "Check the k6 output for $Name." }
}
```

Run each profile once. The default quick mode compresses each window to two seconds. This checks the schedule and response handling in about 22 seconds per profile.

```powershell
Invoke-CloudProfile steady
Invoke-CloudProfile bursty
Invoke-CloudProfile intermittent
Invoke-CloudProfile ramp
```

Use `-Full` to run at the window length in [experiment-plan.json](experiment-plan.json). With the draft configuration, each profile takes one minute of low-rate warmup and ten measured minutes. Each row represents one scheduled window. The CSV excludes warmup and leaves p95 blank during idle windows. Check `requests` against `target_rps × seconds`. k6 can start an extra request near a window boundary. A `low_sample` flag indicates fewer than the configured number of successful requests for estimating p95.

```powershell
Invoke-CloudProfile bursty -Full
Get-ChildItem .\data\local\*.csv
```

The local driver checks the service targets per active window. Its CSV groups requests by scheduled scenario. The quick runs share one host with the API and are intended to check the tooling. Keep the full AWS evaluation separate from local testing.

When finished, stop only the temporary profile container.

```powershell
docker stop cloud-profiles
```

## Configure the lab

| Target | Suggested starting configuration | Request path |
| --- | --- | --- |
| EC2 | One Linux x86-64 On-Demand instance, one application process, Docker. Select a low-cost fixed-performance type in the pilot or record CPU credits for a burstable type. | Regional driver to private instance IP |
| ECS Fargate | One x86-64 Linux task, one application process, start at 0.25 vCPU and 512 MiB. Capture task revision and image digest. | Regional driver to private task IP |
| Lambda | x86-64, start at 512 MiB, on-demand execution, FastAPI ASGI adapter, reserved concurrency and HTTP API throttling chosen at preflight. | Regional driver to IAM-authorized API Gateway HTTP API |

Use a common dedicated load generator in the same AWS region, VPC and availability zone as the EC2 and Fargate targets when possible. Limit app-port ingress to the generator security group. Scope its IAM role to the test Lambda HTTP API routes, and keep the benchmark driver within its scheduled session. Direct private IPs remove the need for an ALB in this lab. If a public IP is needed to pull images or reach the API, retain inbound restrictions and include its charge in the session estimate. Log the HTTPS versus private HTTP path difference as part of the configuration comparison. [API Gateway HTTP API IAM authorization](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-access-control-iam.html) · [AWS VPC pricing](https://aws.amazon.com/vpc/pricing/)

Fix the HTTP method, payload, response correctness check, timeout, retries (disabled), connection settings, logging level and dependency versions. Use lightweight deterministic computation on the benchmark route with predictable response size. Record both container digests if the Lambda runtime entry point requires a different image. Stagger performance tests across targets and keep telemetry sampling low and consistent. Collect EC2 CPU and Fargate CPU/memory where available and Lambda duration, billed duration, throttles and memory information. Treat these as service-specific diagnostics. [Lambda image packaging](https://docs.aws.amazon.com/lambda/latest/dg/python-image.html) · [AWS ECS task metadata and lifecycle timings](https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_DescribeTasks.html)

## Pilot and formal runs

1. **Bring up one target at a time for smoke tests.** Verify payload parity, clock and time zone, permissions, request logging, ability to export a complete sample, and teardown. Store the exact Terraform, application and load runner revisions with each run.
2. **Validate the generator.** The roadmap uses k6 arrival-rate scenarios as the default for controlled offered rates, with one request per iteration, and AWS Signature V4 for IAM HTTP API calls. For a Locust implementation, demonstrate that the schedule maintains comparable offered rates under slow responses and log dropped or delayed starts. Capture scheduled, started, generator-dropped, completed and failed requests separately. Run the generator against a low-overhead target to confirm headroom. Sustained generator saturation or a tooling failure invalidates the paired run. Platform throttles and service timeouts are recorded outcomes. [k6 workload models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/) · [k6 dropped iterations](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/) · [k6 signing support](https://grafana.com/docs/k6/latest/javascript-api/jslib/aws/signaturev4/) · [Locust task throughput](https://github.com/locustio/locust/blob/master/docs/writing-a-locustfile.rst)
3. **Pilot all three rates.** Try the draft at low, medium and high offered load. Check for generator headroom, plausible latency distributions and adequate sample counts. If all targets have the same feasible range and costs across rates, increase the high offered load only within the declared session cap. Freeze the three configurations, request budget, SLO and test traces before formal collection.
4. **Collect calibration runs.** Run each target at each steady rate for one excluded minute of warmup followed by two measured minutes. Repeat on three blocks for 27 calibration runs. A block is a paired repetition across deployments. Spread blocks over separate sessions when possible.
5. **Collect held-out runs.** For each of the three blocks, use identical 10-minute profiles on all three targets, for 36 evaluation runs. Each profile has one excluded, low-rate warmup minute. Randomize target order within each profile and the profile order in each block. Store the seed and planned order. Allow previous traffic to drain before warmup. Budget roughly 8 hours of serial generator runtime for formal runs including prescribed warmup, plus provisioning, transition probes and recovery. Record idle periods as zero demand with timestamps and let Lambda inactivity behavior occur naturally.
6. **Validate every block.** Check timestamps, counts, trace alignment, versions and generator drop metrics. Attribute logger or driver defects explicitly and rerun affected paired conditions as needed. Keep recoverable original artifacts and log reasons for exclusions. Attach each completed request to the minute in which its request started, including responses finishing during drain. Detect platform cold starts from Lambda logs when detectable, with unmatched or ambiguous cases marked unknown. [AWS Lambda execution environment lifecycle](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html)

The draft SLO is p95 of successful responses at or below 250 ms and a started-request failure rate at or below 1%, evaluated per 60-second window. A wrong response body, timeout, or unsuccessful HTTP status is a failed request. Report latency alongside errors and goodput, and flag p95 for windows with fewer than 100 successes. Mark zero-demand windows as having no SLO observation. Report generator drops separately and give an intent-to-serve sensitivity estimate if they are material.

## Measure time to switch

Perform at least three readiness probes per target from a documented inactive state with prepared artifacts and routing, and keep the source serving during each probe. Use EC2 stopped-to-running plus application readiness, Fargate desired count zero-to-one plus application readiness, and Lambda first successful signed invocation after preparing a fresh version or environment. Record the exact Lambda procedure and init evidence. A first invocation and traffic-ready checks for long-running services are different lifecycle operations, so state their boundaries and keep their labels. Treat infrastructure provisioning time as a separate measurement.

Record the UTC time of the start request, first successful application probe from the same driver, and cleanup. Preserve probe cadence and timeouts, and log failures without imputing a zero delay. Derive overlap charges from the resources billed during the readiness interval. Where the model uses related data from a different replica or assumed pricing boundary, document it. Add cutover interruption as an explicit scenario in offline replay. Report it as modeled unless the runner measures interruption by routing test traffic during a real lab cutover.

## Cost and teardown

1. **Estimate before the first apply.** Use a dated, regional on-demand rate card. Estimate duration for the driver and both fixed-capacity targets, including idle and overlap time. Include compute, EC2 storage, Fargate vCPU and memory, Lambda billed duration and invocations, API Gateway requests, public IPv4, ECR, CloudWatch and applicable transfer. Fargate billing includes image pull time and a Linux one-minute minimum. Use Lambda's billed duration from platform data. Start with a $5 pilot allocation and review the forecast before crossing $20 of cumulative spend. Pause new sessions at a $40 cumulative forecast to preserve headroom under the $50 project budget. [EC2 pricing](https://aws.amazon.com/ec2/pricing/on-demand/) · [Fargate pricing](https://aws.amazon.com/fargate/pricing/) · [Lambda pricing](https://aws.amazon.com/lambda/pricing/) · [API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/) · [CloudWatch pricing](https://aws.amazon.com/cloudwatch/pricing/) · [ECR pricing](https://aws.amazon.com/ecr/pricing/)
2. **Bound the experiment.** Set request-rate and run-duration limits and bound Lambda concurrency. Tag study resources, use short log retention and avoid leaving fixed-capacity compute up between sessions. Set AWS Budget alerts for both project months, and track spending in a single local ledger across December and January. Billing data and alerts can lag. [AWS Budgets update behavior](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)
3. **Export and clean up.** Stop the client, close run records, export logs and capture the resource-usage snapshot. Destroy target infrastructure before shared infrastructure at session end. Confirm the project resources are gone, including tasks, instances, volumes, IPs, API integrations and separately retained ECR images or CloudWatch log groups. Track any retained storage with an owner and an end date. Reconcile billing after the session and record discrepancies separately from serving-cost estimates.
