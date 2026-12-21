import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";
import {
  BASE_URL,
  ENDPOINTS,
  pickEndpoint,
  requestHeaders,
} from "./config.js";

const responseCounter = new Counter("load_responses");

function requestEndpoint(endpoint) {
  const response = http.get(`${BASE_URL}${endpoint.path}`, {
    headers: requestHeaders(endpoint),
    tags: { endpoint: endpoint.name },
  });

  responseCounter.add(1, {
    endpoint: endpoint.name,
    status: String(response.status),
  });

  return {
    endpoint,
    response,
    passed: check(response, {
      [`${endpoint.name}: status is 200`]: (result) => result.status === 200,
    }),
  };
}

export function requestWeightedEndpoint() {
  return requestEndpoint(pickEndpoint());
}

export function requestEveryEndpoint() {
  return ENDPOINTS.map(requestEndpoint);
}
