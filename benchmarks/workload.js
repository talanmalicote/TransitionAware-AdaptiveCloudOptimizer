import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';

export const plan = JSON.parse(open('./experiment-plan.json'));
const failures = new Rate('benchmark_failures');
const latency = new Trend('successful_latency', true);

export function arrivalScenario(level, duration, start = 0) {
    const rate = plan.arrival_rates_rps[level];
    if (!Number.isInteger(rate) || rate < 1) {
        throw new Error('Choose an active level from experiment-plan.json: low, medium, or high.');
    }
    return {
        executor: 'constant-arrival-rate',
        rate,
        timeUnit: '1s',
        startTime: `${start}s`,
        duration: `${duration}s`,
        preAllocatedVUs: Math.max(5, rate),
        gracefulStop: '5s',
    };
}

export function serviceThresholds(tag = '') {
    return {
        [`benchmark_failures${tag}`]: [`rate<=${plan.slo.started_request_failure_fraction_max}`],
        [`successful_latency${tag}`]: [`p(95)<=${plan.slo.successful_response_p95_ms_max}`],
        [`dropped_iterations${tag}`]: ['count==0'],
    };
}

function isCorrect(response) {
    if (response.status !== 200) {
        return false;
    }
    try {
        return response.json('result') === 333338333350000;
    } catch {
        return false;
    }
}

export function runBenchmark() {
    // The k6 container shares the API container's network, including its loopback address.
    const response = http.post('http://127.0.0.1:8000/benchmark', null, {
        timeout: '3s',
        redirects: 0,
    });
    const correct = isCorrect(response);
    failures.add(!correct);
    if (correct) {
        latency.add(response.timings.duration);
    }
}
