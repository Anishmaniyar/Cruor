import { sleep } from "k6";
import { envNumber, envString, thresholds } from "./config.js";
import { requestEveryEndpoint } from "./client.js";

export const options = {
  vus: envNumber("SMOKE_VUS", 1),
  duration: envString("SMOKE_DURATION", "30s"),
  thresholds: thresholds({ p95: 500, p99: 1000, errorRate: 0.01 }),
};

export default function () {
  requestEveryEndpoint();
  sleep(1);
}
