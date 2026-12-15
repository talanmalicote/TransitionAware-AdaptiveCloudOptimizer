# Adaptive Cloud Architecture Optimization

**Research roadmap · December 17, 2026–January 25, 2027 · 56 development hours · $20–50 AWS budget**

## Research question and contribution

Under what workload patterns and transition overheads does switching among EC2, ECS Fargate, and Lambda reduce estimated serving cost while meeting latency and reliability objectives for a stateless HTTP service?

The proposed contribution is a reproducible dataset and evaluation of **when switching pays off**. Measure the serving cost and performance of three specified deployments, measure how long each destination takes to become usable, and replay the same workload against policies that differ in how they account for switching. Report where the decision changes, where the service-level objective (SLO) becomes infeasible, and where the data are inconclusive.

The novelty is provisional. Recent studies already compare EC2 and Lambda and use switching or request routing to balance cloud cost and latency. Simply benchmarking three services or adding a deterministic optimizer is insufficient as a novelty claim. The defensible question is whether readiness delay, overlapping resource costs, and plausible cutover interruption change architecture choices for this use case. The [literature matrix](literature-review.md) identifies the closest comparisons and the claims to verify before writing the introduction.

| Question | Hypothesis to test | Evidence |
| --- | --- | --- |
| RQ1. How do demand patterns affect the feasible and lowest-cost deployment? | The lowest estimated cost among SLO-feasible deployments depends on how much time the service spends active or idle. | Client latency, request failures, goodput, and estimated operating cost on paired traces |
| RQ2. When does accounting for a switch alter a recommendation? | Accounting for readiness delay and overlap will suppress more switches on short bursts than on sustained demand changes. | Paired replay against the same forecast-driven policy with transition terms removed from its decisions, plus sensitivity to source overlap and cutover interruption |
| RQ3. What benefit is left after transition overhead? | The transition-aware policy will have fewer switches than a reactive policy, with potential savings over static deployment on sustained mixed demand. | Held-out estimates of cost, SLO violation windows, goodput, switches and transition time, by profile |

## Scope and deployment sketch

Build one stateless FastAPI app with a health route and one deterministic benchmark route. Deploy one fixed EC2 instance, one fixed Fargate task, and an on-demand Lambda behind an HTTP API. Freeze one configuration per architecture after the pilot. Keep the source, request inputs, interpreter version and CPU architecture consistent. Keep the app component portable while allowing entry points to differ. Treat each ingress, configuration and compute service as a complete deployment option.

```mermaid
flowchart LR
    Driver["Regional benchmark driver"] --> EC2["EC2 · FastAPI container"]
    Driver --> ECS["ECS Fargate · FastAPI container"]
    Driver --> API["API Gateway HTTP API"] --> Lambda["Lambda · FastAPI adapter"]
    Driver --> Data["Client timings and outcomes"]
    EC2 --> Telemetry["AWS telemetry and resource usage"]
    ECS --> Telemetry
    Lambda --> Telemetry
    Data --> Replay["Cost model and policy replay"]
    Telemetry --> Replay
    Replay --> Artifacts["Figures, paper and Streamlit demo"]
```

The recommendation uses deterministic decision rules and runs against recorded traces. The study scope is one region, one stateless workload implementation, fixed instance/task capacity and Lambda's native on-demand scaling. Stateful migrations, production cutover, autoscaling-policy tuning, multiple regions and machine learning are future work. The [benchmark protocol](../benchmarks/README.md) specifies the experiment, measurements and teardown.

## Milestones and completion checks

| Dates | Hours | Work | Exit check |
| --- | ---: | --- | --- |
| Dec 17–20 | 6 | Read the closest papers, fill the evidence matrix, and draft the method and hypotheses. Record region, proposed SLOs, and pilot cost limits. | Cite verified claims, identify the closest competing method, and record the pilot variables. |
| Dec 21–27 | 8 | Build the FastAPI app, pin dependencies, and add route contract tests. Package the local Docker and Lambda entry points. | The same fixture returns the same status and body through both entry points. |
| Dec 28–Jan 3 | 13 | Build Terraform, implement an arrival-rate runner and minimal telemetry export, and run one smoke and teardown cycle per target. | A smoke run on each target yields joinable records, and teardown inventory is clear. |
| Jan 4–10 | 9 | Run the pilot, freeze the protocol and rates, collect calibration and held-out blocks, and measure destination readiness. | Every required block is complete or has a recorded exception, with raw artifacts, provenance and a session cost estimate. |
| Jan 11–17 | 10 | Build dated-rate costing, performance lookups, baseline policies and switch replay. Produce paired summaries and sensitivity plots. | The analysis rebuilds from inputs and passes hand-checked cases for stay, switch, delayed readiness, and infeasible demand. |
| Jan 18–25 | 10 | Write the IEEE-style report, add a one-page dashboard and demo, and package the reproducible release. | Rebuild the main figure from release data and record the demo. Verify links, stated limitations, and credentials or identifiers before publishing. |

Deploying and debugging three AWS targets is the largest schedule risk. Run app parity and teardown checks before scheduling full runs. If one target still fails parity or telemetry at the pilot cutoff, finish a two-target study with the available configurations, report the omitted target, and narrow the claim. If all three work but time or budget tightens, keep bursty and ramp traces with at least three paired blocks and treat steady calibration as a supporting comparison. Document any changed scope before using evaluation outcomes to make decisions. Prioritize the dataset, comparison, and manuscript over dashboard polish.

## From measured runs to predicted serving cost

1. For each architecture and calibrated arrival rate, compute per-run p95 response latency, error fraction, goodput and usage. Build a lookup table from calibration runs using a predeclared aggregation rule, such as the median of run summaries. Use the next-higher measured positive rate as a lookup heuristic for intermediate rates. Check for nonmonotonic calibration results and flag above-range predictions as unsupported. Use fixed-capacity idle billing and recorded idle telemetry for zero demand. The [data contract](../data/README.md) specifies inputs and provenance.
2. Calculate total serving cost from observed billable usage and a dated, regional on-demand rate card. Keep warmup and study expenses in the project budget, and charge any idle serving time and applicable request/compute usage to policy scenarios. Reconcile with account-level billing when granularity permits.
3. Freeze the lookup rule, decision horizon, replay settings, and exclusions before inspecting held-out evaluation outcomes. Hold out complete traces and blocks, and check prediction error and SLO misclassification on their scheduled windows. Keep zero-demand periods in the cost series and out of latency or request-rate SLO denominators.

## Recommendation and replay

At each decision boundary, treat the current architecture as state. Forecast the next three one-minute windows using the last completed window's scheduled demand. Initialize the forecast from the low-rate warmup. Enumerate staying and switching once to each destination. Reject options with unsupported demand or projected SLO violations. Among feasible options, minimize total projected dollars over the decision horizon. Count old and new billable resources during overlap exactly once each. Keep the source serving until the destination is ready, and factor any modeled cutover interruption into the request error and goodput estimates. Ties prefer staying. An infeasible decision returns an explicit SLO warning and a stay action. Decisions pause while a switch is pending.

For the first implementation, use median observed readiness per destination and round it up to the next decision boundary. Apply the cutover profile there. Skip options whose destination would start serving at or after the end of the decision horizon. Rate assumptions, rounding and ignored overlap sources belong in the paper's limitations. For an outage scenario, treat requests that the driver starts during the outage interval as failed, then compute successful-request p95 from the remaining samples when timestamps permit. If timestamps or sample counts are insufficient, report that latency metric as unavailable and disclose the error/goodput assumption. Forecasts and rate cards are shared between policies that use them.

| Policy | Decision rule |
| --- | --- |
| Static EC2, static Fargate, static Lambda | Keep one preset platform for the full trace. Show all three and select any headline static reference on calibration data. |
| Reactive | Use the most recent observed demand and choose the lowest-cost feasible architecture for one window, without transition terms in the choice. |
| Forecast policy without transition terms | Use the same forecast, horizon and tie-break as the proposed policy, with instantaneous, free switching assumed during decision-making. |
| Transition-aware | Use the same forecast and evaluate candidate schedules with the measured readiness delays and modeled switching costs. |

Score every policy under the same simulated transition rules. Start switching policies on EC2, or freeze a common eligible platform at pilot cutoff if EC2 is excluded. Start each static policy on its own already-ready deployment. Document the initial-state difference. Evaluate continuing service within a trace and account for any billed overlap accrued by the trace end. Report unfinished switches. Decisions may use past demand and calibration parameters only. Held-out per-platform records feed the outcome evaluation after a decision, at matching scheduled windows. If a replay state is unmeasured, such as the first traffic on a newly started target, identify the approximation and test an adverse sensitivity scenario.

## Analysis and release criteria

- Report raw block values and paired policy differences per profile. With three independent blocks per profile, show individual pairs and ranges. Treat findings as exploratory. If additional independent blocks support interval estimation, resample whole paired blocks. Avoid treating requests or overlapping windows as independent replicas.
- Report cost, windows meeting both SLOs, request failure rate, goodput, switches, delays and indefinite states such as unsupported demand. A low-cost replay with worse SLO compliance does not demonstrate savings at equivalent service quality.
- Test zero, typical and high transition delays, alternative rate and overlap assumptions, a specified cutover outage scenario, and at least one alternate decision horizon. Show the smallest sustained cost difference or dwell time needed to recover switching cost in a simple feasible case. Use observed readiness order statistics descriptively and label assumed values.
- Publish a sanitized dataset or documented artifact download, an exact reproduction command for each main figure, an architecture diagram, the IEEE-style report, and a short local dashboard demonstration. Use released replay output in the dashboard and label modeled outcomes. Add GitHub Actions checks for the local tests and Terraform formatting once implementation exists.
- Discuss external validity explicitly. Results concern these resource sizes, ingress paths, workload traces, region and on-demand prices. This lab cannot establish the costs of state transfer, production cutover, staffing, or an availability architecture.

## First 90 minutes

1. Spend 30 minutes reading the abstract and methods of the closest full-text papers in the [literature matrix](literature-review.md). Request the full I-SMAC paper through your library if access is unavailable.
2. Spend 25 minutes writing a one-paragraph gap statement and recording where the supporting papers stop. Add the strongest counterexample you find.
3. Spend 20 minutes reviewing the [draft pilot settings](../benchmarks/experiment-plan.json) and recording a region and initial demand cap. Keep the performance thresholds marked provisional until they are frozen after the pilot.
4. Spend 15 minutes creating the first task for app parity. Define an input, a response body, and an acceptance check that applies to both entry points.
