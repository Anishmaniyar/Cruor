import { sleep } from "k6";
import { envNumber, envString, thresholds } from "./config.js";
import { requestWeightedEndpoint } from "./client.js";

const peakVus = envNumber("STRESS_VUS", 100);

export const options = {
  scenarios: {
    stress: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: envString("STRESS_RAMP_UP", "1m"), target: peakVus },
        { duration: envString("STRESS_HOLD", "2m"), target: peakVus },
        { duration: envString("STRESS_RAMP_DOWN", "30s"), target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: thresholds({ p95: 2000, p99: 4000, errorRate: 0.05, checkRate: 0.95 }),
};

export default function () {
  requestWeightedEndpoint();
  sleep(1);
}
