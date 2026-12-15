import { arrivalScenario, plan, runBenchmark, serviceThresholds } from './workload.js';

const profile = __ENV.PROFILE;
const levels = plan.holdout_profiles[profile];
if (!Array.isArray(levels) || levels.length === 0) {
    throw new Error('Set PROFILE to steady, bursty, intermittent, or ramp.');
}
const quick = __ENV.QUICK === '1';
const seconds = quick ? 2 : plan.decision_window_seconds;
const warmup = plan.warmup_windows * seconds;

const scenarios = {};
const thresholds = {};
if (warmup > 0) {
    scenarios.warmup = arrivalScenario('low', warmup);
}

const windows = levels.map((level, index) => {
    const name = `window_${index + 1}`;
    const tag = `{scenario:${name}}`;
    const rate = plan.arrival_rates_rps[level];
    // Skipping a zero-rate scenario keeps the gap in the timeline without sending requests.
    if (rate !== 0) {
        scenarios[name] = arrivalScenario(level, seconds, warmup + index * seconds);
        Object.assign(thresholds, serviceThresholds(tag));
        thresholds[`http_reqs${tag}`] = ['count>0'];
    }
    return { name, tag, level, rate };
});

export const options = { scenarios, thresholds };
export default runBenchmark;

export function handleSummary(data) {
    const rows = [
        'profile,window,seconds,level,target_rps,requests,failures,dropped,p95_ms,low_sample',
    ];
    for (const { name, tag, level, rate } of windows) {
        const base = [profile, name, seconds, level, rate];
        if (rate === 0) {
            rows.push([...base, 0, 0, 0, '', ''].join(','));
            continue;
        }
        const requests = data.metrics[`http_reqs${tag}`]?.values.count ?? 0;
        const dropped = data.metrics[`dropped_iterations${tag}`]?.values.count ?? 0;
        const failureRate = data.metrics[`benchmark_failures${tag}`]?.values.rate ?? 0;
        const failures = Math.round(requests * failureRate);
        const successes = requests - failures;
        const p95 = data.metrics[`successful_latency${tag}`]?.values['p(95)'];
        const latency = successes > 0 ? p95.toFixed(3) : '';
        const lowSample = successes < plan.slo.flag_p95_below_success_count;
        rows.push([...base, requests, failures, dropped, latency, lowSample].join(','));
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const mode = quick ? 'quick' : 'full';
    const csv = rows.join('\n') + '\n';
    return { stdout: csv, [`/results/${profile}-${mode}-${stamp}.csv`]: csv };
}
