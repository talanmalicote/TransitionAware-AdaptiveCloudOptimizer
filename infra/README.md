# Infrastructure layout

Use four small Terraform roots so the shared lab can persist through a timed benchmark session while each target can be created or removed independently. Pass shared IDs and image digests explicitly. Document the variables and outputs for every root when implementing it.

| Root | Planned resources |
| --- | --- |
| [shared/](shared/) | VPC, subnet, study security groups, regional benchmark driver, ECR and shared tags |
| [ec2/](ec2/) | One Linux On-Demand instance, root volume, instance role and container startup |
| [fargate/](fargate/) | ECS cluster, Linux task definition, task roles and one-replica service |
| [lambda/](lambda/) | Lambda function, execution role, IAM-authorized API Gateway HTTP API and log groups |

Use a fixed region and x86-64 application builds for the benchmark. Use one source revision across deployments and pin the actual image digest for each entry point. Keep the AWS provider lock files with the corresponding roots. Local Terraform state belongs outside version control.

Implement a documented apply and destroy sequence, including how to export measurements before deleting log groups and how to verify the removal of load-bearing and billable resources. The [benchmark protocol](../benchmarks/README.md) covers the deployment boundary and preflight.
