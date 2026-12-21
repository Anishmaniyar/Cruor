import { sleep } from "k6";
import { envNumber, envString, thresholds } from "./config.js";
import { requestWeightedEndpoint } from "./client.js";

export const options = {
  vus: envNumber("SOAK_VUS", 20),
  duration: envString("SOAK_DURATION", "10m"),
  thresholds: thresholds({ p95: 1000, p99: 2000, errorRate: 0.01 }),
};

export default function () {
  requestWeightedEndpoint();
  sleep(1);
}
