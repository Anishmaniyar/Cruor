import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate } from "k6/metrics";
import { BASE_URL, envNumber, envString } from "./config.js";

const loginDuration = new Trend("login_duration", true);
const browseDuration = new Trend("browse_duration", true);
const bookingDuration = new Trend("booking_duration", true);
const failures = new Rate("workflow_failures");

const DONOR_EMAIL = envString("LOAD_DONOR_EMAIL", "load-donor@cruor.test");
const HOSPITAL_EMAIL = envString("LOAD_HOSPITAL_EMAIL", "load-source@cruor.test");
const PASSWORD = envString("LOAD_PASSWORD", "LoadTest@1234");

export const options = {
  scenarios: {
    api_workflows: {
      executor: "ramping-vus",
      startVUs: envNumber("API_START_VUS", 1),
      stages: [
        {
          duration: envString("API_RAMP_UP", "5s"),
          target: envNumber("API_VUS", 10),
        },
        {
          duration: envString("API_HOLD", "20s"),
          target: envNumber("API_VUS", 10),
        },
        {
          duration: envString("API_RAMP_DOWN", "5s"),
          target: 0,
        },
      ],
      gracefulRampDown: "5s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.10"],
    workflow_failures: ["rate<0.10"],
  },
};

function jsonHeaders(token) {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function login(email) {
  const response = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email, password: PASSWORD }),
    { headers: jsonHeaders(), tags: { endpoint: "auth_login" } },
  );
  loginDuration.add(response.timings.duration);

  const ok = check(response, {
    "login returns a token": (r) => r.status === 200 && !!r.json("data.accessToken"),
  });
  failures.add(!ok);

  return ok ? response.json("data.accessToken") : null;
}

export function setup() {
  const hospitalToken = login(HOSPITAL_EMAIL);
  const donorToken = login(DONOR_EMAIL);

  const hospital = http.get(`${BASE_URL}/api/v1/auth/hospital-me`, {
    headers: jsonHeaders(hospitalToken),
    tags: { endpoint: "hospital_me" },
  });

  return {
    hospitalToken,
    donorToken,
    hospitalId: hospital.json("data.id"),
  };
}

function browseAppointments(data) {
  const response = http.get(`${BASE_URL}/api/v1/appointments/my`, {
    headers: jsonHeaders(data.donorToken),
    tags: { endpoint: "appointment_browse" },
  });
  browseDuration.add(response.timings.duration);
  failures.add(
    !check(response, { "appointments browse is 200": (r) => r.status === 200 }),
  );
}

function bookAppointment(data) {
  const list = http.get(`${BASE_URL}/api/v1/appointments/my`, {
    headers: jsonHeaders(data.donorToken),
    tags: { endpoint: "appointment_precheck" },
  });

  const active = (list.json("data.appointments") || []).find(
    (a) => a.status === "BOOKED" || a.status === "CONFIRMED",
  );
  if (active) {
    http.patch(
      `${BASE_URL}/api/v1/appointments/${active.id}/cancel`,
      null,
      {
        headers: jsonHeaders(data.donorToken),
        tags: { endpoint: "appointment_cleanup" },
      },
    );
  }

  const days = 60 + Math.floor(Math.random() * 60);
  const date = new Date();
  date.setDate(date.getDate() + days);
  const hour = String(9 + Math.floor(Math.random() * 8)).padStart(2, "0");
  const minute = String(Math.floor(Math.random() * 60)).padStart(2, "0");

  const response = http.post(
    `${BASE_URL}/api/v1/appointments`,
    JSON.stringify({
      hospitalId: data.hospitalId,
      appointmentDate: date.toISOString().slice(0, 10),
      appointmentTime: `${hour}:${minute}`,
    }),
    { headers: jsonHeaders(data.donorToken), tags: { endpoint: "appointment_book" } },
  );
  bookingDuration.add(response.timings.duration);

  const ok = check(response, {
    "appointment booking is 201 or 409": (r) => r.status === 201 || r.status === 409,
  });
  failures.add(!ok);

  if (response.status === 201) {
    const id = response.json("data.appointment.id");
    http.patch(
      `${BASE_URL}/api/v1/appointments/${id}/cancel`,
      null,
      {
        headers: jsonHeaders(data.donorToken),
        tags: { endpoint: "appointment_cancel" },
      },
    );
  }
}

function browseCampaigns(data) {
  const response = http.get(`${BASE_URL}/api/v1/campaigns`, {
    headers: jsonHeaders(data.donorToken),
    tags: { endpoint: "campaign_browse" },
  });
  browseDuration.add(response.timings.duration);
  failures.add(
    !check(response, { "campaign browse is 200": (r) => r.status === 200 }),
  );
}

function browseInventory(data) {
  const response = http.get(`${BASE_URL}/api/v1/blood-units/inventory`, {
    headers: jsonHeaders(data.hospitalToken),
    tags: { endpoint: "inventory_browse" },
  });
  browseDuration.add(response.timings.duration);
  failures.add(
    !check(response, { "inventory browse is 200": (r) => r.status === 200 }),
  );
}

function browseBloodRequests(data) {
  const response = http.get(`${BASE_URL}/api/v1/blood-requests/available`, {
    headers: jsonHeaders(data.hospitalToken),
    tags: { endpoint: "blood_request_browse" },
  });
  browseDuration.add(response.timings.duration);
  failures.add(
    !check(response, { "blood requests browse is 200": (r) => r.status === 200 }),
  );
}

function browseTransfers(data) {
  const response = http.get(`${BASE_URL}/api/v1/blood-transfers/sent`, {
    headers: jsonHeaders(data.hospitalToken),
    tags: { endpoint: "transfer_browse" },
  });
  browseDuration.add(response.timings.duration);
  failures.add(
    !check(response, { "transfer browse is 200": (r) => r.status === 200 }),
  );
}

const ACTIONS = [
  { weight: 1, run: (data) => login(HOSPITAL_EMAIL) && undefined },
  { weight: 2, run: browseAppointments },
  { weight: 2, run: bookAppointment },
  { weight: 2, run: browseCampaigns },
  { weight: 2, run: browseInventory },
  { weight: 2, run: browseBloodRequests },
  { weight: 1, run: browseTransfers },
];

const totalWeight = ACTIONS.reduce((sum, action) => sum + action.weight, 0);

function pickAction() {
  let target = Math.random() * totalWeight;
  for (const action of ACTIONS) {
    target -= action.weight;
    if (target <= 0) return action;
  }
  return ACTIONS[0];
}

export default function (data) {
  pickAction().run(data);
  sleep(0.5 + Math.random() * 0.5);
}
