# Adaptive Cloud Architecture Optimization

This independent research project studies when a stateless HTTP service should stay on its current AWS deployment or move among EC2, ECS on Fargate, and Lambda behind API Gateway. The study will combine repeatable benchmarks with an offline replay of architecture recommendations.

**Status.** This workspace contains the repository scaffold and draft research protocol. Implementation, cloud measurements, and policy evaluation are planned.

Start with the [research roadmap](docs/research-plan.md), then review the [literature matrix](docs/literature-review.md) and [benchmark protocol](benchmarks/README.md). The [draft experiment configuration](benchmarks/experiment-plan.json) holds pilot settings and trace shapes.

## Repository layout

| Path | Intended contents |
| --- | --- |
| [app/](app/) | Shared FastAPI workload, container packaging, and Lambda entry point |
| [infra/](infra/) | Terraform roots for shared lab resources and each AWS deployment |
| [benchmarks/](benchmarks/) | Workload profiles, runner, telemetry export, and experiment protocol |
| [data/](data/) | Dataset contract, private working captures, and sanitized release data |
| [analysis/](analysis/) | Processing scripts, cost model inputs, reporting, and figures |
| [optimizer/](optimizer/) | Deterministic recommendation policies and trace replay |
| [dashboard/](dashboard/) | Streamlit view of a completed replay |
| [tests/](tests/) | Application parity, data validation, and optimizer regression cases |
| [docs/](docs/) | Research roadmap, literature review, and lab architecture |
| [paper/](paper/) | IEEE-style manuscript, verified bibliography, and release materials |
| [.github/workflows/](.github/workflows/) | Planned local-only lint and test jobs for GitHub Actions |

## First work session

1. Read the closest prior work in the literature matrix and record which papers measure time to readiness, traffic interruption, and switching cost.
2. Record the proposed research questions, pilot limits, and service-level objectives before deploying anything. The roadmap lists the decisions to freeze after the pilot.
3. Implement and smoke-test the shared FastAPI route locally. Use the same test input to verify that the container and Lambda handlers produce equivalent successful responses.

Study-owned AWS resources, a versioned rate card, and a cleanup check are prerequisites for the paid pilot. The [benchmark protocol](benchmarks/README.md) describes the run sequence.
