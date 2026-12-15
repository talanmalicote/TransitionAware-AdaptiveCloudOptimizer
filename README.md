# When Does Switching Pay Off?

**How long must a change in traffic last for a switch between AWS deployments to pay for itself?**

Imagine traffic to an API on AWS Lambda jumping from 5 to 50 requests per second. Even if Fargate would cost less at that rate, Lambda keeps serving requests while the new task starts. If the spike ends before Fargate is ready, the team pays for startup without getting any savings during the spike.

This independent study will benchmark the same stateless API on **Amazon EC2, Amazon ECS on Fargate, and AWS Lambda**. It will estimate when switching in each direction saves money while meeting latency and reliability targets.

**Current stage · Research design.** The literature review, benchmark protocol, and pilot settings are available. The next milestone is to verify that the Docker and Lambda versions of the FastAPI application return the same response for the same input. AWS measurements and policy results are pending.

[Research plan](docs/research-plan.md) · [Literature review](docs/literature-review.md) · [Benchmark protocol](benchmarks/README.md) · [Pilot settings](benchmarks/experiment-plan.json)

## Experiment design

A regional load generator will send the same request schedule to each deployment in separate runs. The comparison includes the network path a request takes to reach the application.

```mermaid
flowchart LR
    Load["Load generator"] --> EC2["EC2 · Docker"]
    Load --> ECS["ECS · Fargate"]
    Load --> API["API Gateway"] --> Lambda["Lambda"]
    EC2 --> Records["Request and usage records"]
    ECS --> Records
    Lambda --> Records
    Records --> Replay["Offline policy replay"]
    Readiness["Startup measurements"] --> Replay
    Prices["Regional AWS prices"] --> Replay
```

| Pilot setting | Proposed value |
| --- | --- |
| Active request rates | 5, 20, and 50 requests per second |
| Traffic patterns | Steady, bursty, intermittent, and increasing |
| Calibration | 3 deployments × 3 active rates × 3 repetitions = 27 runs |
| Evaluation | 3 deployments × 4 traffic patterns × 3 repetitions = 36 runs |
| Latency target | 95th percentile of successful response times at or below 250 ms |
| Reliability target | At most 1% of started requests fail |

The study will evaluate both targets in each minute with traffic. Idle minutes still count toward cost. Separate startup trials will measure how long each destination takes to serve its first successful request.

## How the study will evaluate a switch

**Break-even analysis.** The study will hold the peak request rate constant and vary the duration of the spike. For each duration, it will compare the cost of staying with the total cost of switching, including any overlap. The main result for each direction will be the shortest tested duration at which switching saves money and both options meet the service targets. Some comparisons may never reach that point within the tested range.

**Policy comparison.** The study will replay previously unseen workloads using four strategies. Each strategy sees only demand observed up to the decision point.

| Strategy | How it chooses a deployment |
| --- | --- |
| Static | Stay on one platform for the full run. Evaluate all three separately. |
| Reactive | Choose the cheapest option expected to meet the targets for the next minute. |
| Forecast only | Minimize projected cost over three minutes, assuming switches are immediate and free. |
| Transition-aware | Use the same forecast and include startup delays and overlapping charges in each decision. |

The offline replay will charge every strategy for the switches it makes. Comparing the two forecast strategies will show whether accounting for startup delays and overlap changes total cost, switch count, or time spent outside the service targets. A separate scenario will model how a brief interruption during cutover affects the failure rate.

## Project files

| Area | Contents |
| --- | --- |
| [Infrastructure](infra/README.md) | Terraform layout for the shared lab and three deployments |
| [Data](data/README.md) | Fields and units for request logs, readiness trials, cost estimates, and replay results |
| [Paper](paper/README.md) | IEEE-style manuscript outline and demonstration plan |

Planned implementation directories include `app/` for the shared FastAPI service, `tests/` for correctness checks, `optimizer/` for recommendation rules, `analysis/` for cost and performance figures, and `dashboard/` for the Streamlit demo.
