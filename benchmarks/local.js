import { arrivalScenario, plan, runBenchmark, serviceThresholds } from './workload.js';

export const options = {
    scenarios: {
        local: arrivalScenario(__ENV.LEVEL || 'low', plan.decision_window_seconds),
    },
    thresholds: serviceThresholds(),
};

export default runBenchmark;
