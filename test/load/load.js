import { sleep } from "k6";
import { envNumber, envString, thresholds } from "./config.js";
import { requestWeightedEndpoint } from "./client.js";

const targetVus = envNumber("LOAD_VUS", 20);

export const options = {
  scenarios: {
    steady_load: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: envString("LOAD_RAMP_UP", "30s"), target: targetVus },
        { duration: envString("LOAD_HOLD", "1m"), target: targetVus },
        { duration: envString("LOAD_RAMP_DOWN", "30s"), target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: thresholds({ p95: 1000, p99: 2000, errorRate: 0.01 }),
};

export default function () {
  requestWeightedEndpoint();
  sleep(1);
}
