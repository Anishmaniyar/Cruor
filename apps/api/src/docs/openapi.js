import { schemas } from "./schemas.js";

const json = (schema) => ({
  "application/json": {
    schema,
  },
});

const errorResponses = {
  400: { description: "Bad request", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
  401: { description: "Unauthorized", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
  403: { description: "Forbidden", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
  404: { description: "Not found", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
  409: { description: "Conflict", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
  500: { description: "Internal server error", content: json({ $ref: "#/components/schemas/ErrorResponse" }) },
};

const paths = {
  "/api/v1/health": {
    get: {
      tags: ["System"],
      summary: "Health check",
      responses: {
        200: { description: "API is reachable", content: json({ $ref: "#/components/schemas/HealthResponse" }) },
      },
    },
  },
  "/api/v1/auth/register": {
    post: {
      tags: ["Auth"],
      summary: "Register donor",
      requestBody: { required: true, content: json({ $ref: "#/components/schemas/User" }) },
      responses: { 201: { description: "Donor registered" }, ...errorResponses },
    },
  },
  "/api/v1/auth/login": {
    post: {
      tags: ["Auth"],
      summary: "Donor login",
      requestBody: { required: true, content: json({ type: "object", properties: { email: { type: "string" }, password: { type: "string" } }, required: ["email", "password"] }) },
      responses: { 200: { description: "Login successful" }, ...errorResponses },
    },
  },
  "/api/v1/auth/logout": { post: { tags: ["Auth"], summary: "Donor logout", security: [{ cookieAuth: [] }], responses: { 200: { description: "Logged out" }, ...errorResponses } } },
  "/api/v1/auth/refresh": { post: { tags: ["Auth"], summary: "Refresh access token", responses: { 200: { description: "Token refreshed" }, ...errorResponses } } },
  "/api/v1/auth/me": { get: { tags: ["Auth"], summary: "Current donor", security: [{ cookieAuth: [] }], responses: { 200: { description: "Donor profile", content: json({ $ref: "#/components/schemas/User" }) }, ...errorResponses } } },
  "/api/v1/auth/change-password": { patch: { tags: ["Auth"], summary: "Change donor password", security: [{ cookieAuth: [] }], responses: { 200: { description: "Password changed" }, ...errorResponses } } },
  "/api/v1/auth/hospital-register": { post: { tags: ["Auth"], summary: "Register hospital", requestBody: { required: true, content: json({ $ref: "#/components/schemas/Hospital" }) }, responses: { 201: { description: "Hospital registered" }, ...errorResponses } } },
  "/api/v1/auth/hospital-login": { post: { tags: ["Auth"], summary: "Hospital login", requestBody: { required: true, content: json({ type: "object", properties: { email: { type: "string" }, password: { type: "string" } }, required: ["email", "password"] }) }, responses: { 200: { description: "Login successful" }, ...errorResponses } } },
  "/api/v1/auth/hospital-me": { get: { tags: ["Auth"], summary: "Current hospital", security: [{ cookieAuth: [] }], responses: { 200: { description: "Hospital profile", content: json({ $ref: "#/components/schemas/Hospital" }) }, ...errorResponses } } },
  "/api/v1/auth/hospital-logout": { post: { tags: ["Auth"], summary: "Hospital logout", security: [{ cookieAuth: [] }], responses: { 200: { description: "Logged out" }, ...errorResponses } } },
  "/api/v1/auth/hospital/change-password": { post: { tags: ["Auth"], summary: "Change hospital password", security: [{ cookieAuth: [] }], responses: { 200: { description: "Password changed" }, ...errorResponses } } },

  "/api/v1/appointments": {
    post: { tags: ["Appointments"], summary: "Book appointment", security: [{ cookieAuth: [] }], responses: { 201: { description: "Appointment booked", content: json({ $ref: "#/components/schemas/Appointment" }) }, ...errorResponses } },
  },
  "/api/v1/appointments/my": { get: { tags: ["Appointments"], summary: "My appointments", security: [{ cookieAuth: [] }], responses: { 200: { description: "Appointment list", content: json({ type: "array", items: { $ref: "#/components/schemas/Appointment" } }) }, ...errorResponses } } },
  "/api/v1/appointments/hospital-my": { get: { tags: ["Appointments"], summary: "Hospital appointments", security: [{ cookieAuth: [] }], responses: { 200: { description: "Appointment list" }, ...errorResponses } } },
  "/api/v1/appointments/hospital-my/{id}": { get: { tags: ["Appointments"], summary: "Hospital appointment by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Appointment" }, ...errorResponses } } },
  "/api/v1/appointments/{id}": { get: { tags: ["Appointments"], summary: "Appointment by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Appointment" }, ...errorResponses } } },
  "/api/v1/appointments/{id}/cancel": { patch: { tags: ["Appointments"], summary: "Cancel appointment", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Cancelled" }, ...errorResponses } } },
  "/api/v1/appointments/{id}/confirm": { patch: { tags: ["Appointments"], summary: "Confirm appointment", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Confirmed" }, ...errorResponses } } },
  "/api/v1/appointments/{id}/no-show": { patch: { tags: ["Appointments"], summary: "Mark no show", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Updated" }, ...errorResponses } } },
  "/api/v1/appointments/{id}/complete": { patch: { tags: ["Appointments"], summary: "Complete appointment", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Completed" }, ...errorResponses } } },

  "/api/v1/campaigns": {
    get: { tags: ["Campaigns"], summary: "List campaigns", security: [{ cookieAuth: [] }], responses: { 200: { description: "Campaign list" }, ...errorResponses } },
    post: { tags: ["Campaigns"], summary: "Create campaign", security: [{ cookieAuth: [] }], requestBody: { required: true, content: json({ $ref: "#/components/schemas/Campaign" }) }, responses: { 201: { description: "Campaign created" }, ...errorResponses } },
  },
  "/api/v1/campaigns/my-registration": { get: { tags: ["Campaigns"], summary: "My campaign registration", security: [{ cookieAuth: [] }], responses: { 200: { description: "Registration" }, ...errorResponses } } },
  "/api/v1/campaigns/hospital": { get: { tags: ["Campaigns"], summary: "Hospital campaigns", security: [{ cookieAuth: [] }], responses: { 200: { description: "Campaign list" }, ...errorResponses } } },
  "/api/v1/campaigns/hospital/{id}": { get: { tags: ["Campaigns"], summary: "Hospital campaign by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Campaign" }, ...errorResponses } } },
  "/api/v1/campaigns/{id}": { get: { tags: ["Campaigns"], summary: "Campaign by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Campaign" }, ...errorResponses } } },
  "/api/v1/campaigns/{id}/register": { post: { tags: ["Campaigns"], summary: "Register for campaign", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Registered" }, ...errorResponses } } },
  "/api/v1/campaigns/{id}/cancel-registration": { patch: { tags: ["Campaigns"], summary: "Cancel campaign registration", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Cancelled" }, ...errorResponses } } },
  "/api/v1/campaigns/{id}/registrations": { get: { tags: ["Campaigns"], summary: "Campaign registrations", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Registrations" }, ...errorResponses } } },
  "/api/v1/campaigns/{id}": {
    patch: { tags: ["Campaigns"], summary: "Update campaign", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], requestBody: { required: true, content: json({ $ref: "#/components/schemas/Campaign" }) }, responses: { 200: { description: "Updated" }, ...errorResponses } },
  },

  "/api/v1/donations/appointments/{appointmentId}": { post: { tags: ["Donations"], summary: "Record appointment donation", security: [{ cookieAuth: [] }], parameters: [{ name: "appointmentId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 201: { description: "Donation recorded" }, ...errorResponses } } },
  "/api/v1/donations/campaigns/{registrationId}": { post: { tags: ["Donations"], summary: "Record campaign donation", security: [{ cookieAuth: [] }], parameters: [{ name: "registrationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 201: { description: "Donation recorded" }, ...errorResponses } } },
  "/api/v1/donations/my": { get: { tags: ["Donations"], summary: "My donations", security: [{ cookieAuth: [] }], responses: { 200: { description: "Donation list", content: json({ type: "array", items: { $ref: "#/components/schemas/Donation" } }) }, ...errorResponses } } },
  "/api/v1/donations/my/{id}": { get: { tags: ["Donations"], summary: "Donation by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Donation" }, ...errorResponses } } },
  "/api/v1/donations/hospital": { get: { tags: ["Donations"], summary: "Hospital donations", security: [{ cookieAuth: [] }], responses: { 200: { description: "Donation list" }, ...errorResponses } } },
  "/api/v1/donations/{id}/reject": { patch: { tags: ["Donations"], summary: "Reject donation", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Rejected" }, ...errorResponses } } },
  "/api/v1/donations/dashboard-page": { get: { tags: ["Donations"], summary: "Donation dashboard data", security: [{ cookieAuth: [] }], responses: { 200: { description: "Dashboard data" }, ...errorResponses } } },

  "/api/v1/blood-units/hospital": { get: { tags: ["Blood Units"], summary: "Hospital blood units", security: [{ cookieAuth: [] }], responses: { 200: { description: "Blood unit list" }, ...errorResponses } } },
  "/api/v1/blood-units/inventory": { get: { tags: ["Blood Units"], summary: "Blood unit inventory", security: [{ cookieAuth: [] }], parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 10 } }, { name: "bloodGroup", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Grouped counts and filtered unit list" }, ...errorResponses } } },
  "/api/v1/blood-units/inventory/{id}": { get: { tags: ["Blood Units"], summary: "Blood unit by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Blood unit" }, ...errorResponses } } },
  "/api/v1/blood-units/{id}/status": { patch: { tags: ["Blood Units"], summary: "Update blood unit status", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Updated" }, ...errorResponses } } },
  "/api/v1/blood-units/{id}/expire": { patch: { tags: ["Blood Units"], summary: "Expire blood unit", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Expired" }, ...errorResponses } } },

  "/api/v1/blood-requests": {
    post: { tags: ["Blood Requests"], summary: "Create blood request", security: [{ cookieAuth: [] }], requestBody: { required: true, content: json({ $ref: "#/components/schemas/BloodRequest" }) }, responses: { 201: { description: "Request created" }, ...errorResponses } },
  },
  "/api/v1/blood-requests/offers/incoming": { get: { tags: ["Offers"], summary: "Incoming offers (paginated)", security: [{ cookieAuth: [] }], parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } }], responses: { 200: { description: "Offer list with pagination" }, ...errorResponses } } },
  "/api/v1/blood-requests/offers/outgoing": { get: { tags: ["Offers"], summary: "Outgoing offers (paginated)", security: [{ cookieAuth: [] }], parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } }], responses: { 200: { description: "Offer list with pagination" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/offers/{responseId}/reject": { patch: { tags: ["Offers"], summary: "Reject an incoming offer", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "responseId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Offer rejected" }, ...errorResponses } } },
  "/api/v1/blood-requests/my": { get: { tags: ["Blood Requests"], summary: "My blood requests", security: [{ cookieAuth: [] }], responses: { 200: { description: "Request list" }, ...errorResponses } } },
  "/api/v1/blood-requests/available": { get: { tags: ["Blood Requests"], summary: "Available blood requests", security: [{ cookieAuth: [] }], responses: { 200: { description: "Request list" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}": {
    get: { tags: ["Blood Requests"], summary: "Blood request by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Blood request" }, ...errorResponses } },
    patch: { tags: ["Blood Requests"], summary: "Update an open request you own", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Request updated" }, ...errorResponses } },
  },
  "/api/v1/blood-requests/{id}/responses": { get: { tags: ["Blood Requests"], summary: "Request responses", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Responses" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/my-response": { get: { tags: ["Blood Requests"], summary: "My response to request", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Response" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/accept": { post: { tags: ["Blood Requests"], summary: "Accept blood request", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Accepted" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/reject": { post: { tags: ["Blood Requests"], summary: "Reject blood request", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Rejected" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/cancel": { patch: { tags: ["Blood Requests"], summary: "Cancel blood request", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Cancelled" }, ...errorResponses } } },
  "/api/v1/blood-requests/{id}/select-offer/{responseId}": {
    post: {
      tags: ["Blood Requests"],
      summary: "Select offer",
      security: [{ cookieAuth: [] }],
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        { name: "responseId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
      ],
      responses: { 200: { description: "Offer selected" }, ...errorResponses },
    },
  },

  "/api/v1/blood-transfers": {
    post: { tags: ["Blood Transfers"], summary: "Create blood transfer", security: [{ cookieAuth: [] }], requestBody: { required: true, content: json({ $ref: "#/components/schemas/BloodTransfer" }) }, responses: { 201: { description: "Transfer created" }, ...errorResponses } },
    get: { tags: ["Blood Transfers"], summary: "List transfers", security: [{ cookieAuth: [] }], responses: { 200: { description: "Transfer list" }, ...errorResponses } },
  },
  "/api/v1/blood-transfers/sent": { get: { tags: ["Blood Transfers"], summary: "Sent transfers (paginated)", security: [{ cookieAuth: [] }], parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } }], responses: { 200: { description: "Transfer list with pagination" }, ...errorResponses } } },
  "/api/v1/blood-transfers/received": { get: { tags: ["Blood Transfers"], summary: "Received transfers (paginated)", security: [{ cookieAuth: [] }], parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } }], responses: { 200: { description: "Transfer list with pagination" }, ...errorResponses } } },
  "/api/v1/blood-transfers/{id}": { get: { tags: ["Blood Transfers"], summary: "Transfer by id", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Transfer" }, ...errorResponses } } },
  "/api/v1/blood-transfers/{id}/status": { patch: { tags: ["Blood Transfers"], summary: "Update transfer status", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Updated" }, ...errorResponses } } },
  "/api/v1/blood-transfers/{id}/cancel": { patch: { tags: ["Blood Transfers"], summary: "Cancel transfer", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Cancelled" }, ...errorResponses } } },

  "/api/v1/hospitals": { get: { tags: ["Hospitals"], summary: "List hospitals", responses: { 200: { description: "Hospital list" }, ...errorResponses } } },
  "/api/v1/hospitals/search": { get: { tags: ["Hospitals"], summary: "Search hospitals", responses: { 200: { description: "Hospital list" }, ...errorResponses } } },
  "/api/v1/hospitals/{id}": {
    get: { tags: ["Hospitals"], summary: "Hospital by id", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Hospital" }, ...errorResponses } },
    patch: { tags: ["Hospitals"], summary: "Update hospital", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], requestBody: { required: true, content: json({ $ref: "#/components/schemas/Hospital" }) }, responses: { 200: { description: "Updated" }, ...errorResponses } },
  },

  "/api/v1/notification": { get: { tags: ["Notifications"], summary: "List notifications", security: [{ cookieAuth: [] }], responses: { 200: { description: "Notification list" }, ...errorResponses } } },
  "/api/v1/notification/{id}/read": { patch: { tags: ["Notifications"], summary: "Mark notification read", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Updated" }, ...errorResponses } } },
  "/api/v1/notification/{id}": { delete: { tags: ["Notifications"], summary: "Delete notification", security: [{ cookieAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Deleted" }, ...errorResponses } } },
  "/api/v1/notification/read-all": { patch: { tags: ["Notifications"], summary: "Mark all notifications read", security: [{ cookieAuth: [] }], responses: { 200: { description: "Updated" }, ...errorResponses } } },

  "/api/v1/eligibility": { get: { tags: ["Eligibility"], summary: "Check eligibility", security: [{ cookieAuth: [] }], responses: { 200: { description: "Eligibility result" }, ...errorResponses } } },
  "/api/v1/eligibility/screening": { post: { tags: ["Eligibility"], summary: "Submit health screening", security: [{ cookieAuth: [] }], responses: { 200: { description: "Screening submitted" }, ...errorResponses } } },

  "/api/v1/dashboard": { get: { tags: ["Dashboard"], summary: "Donor dashboard", security: [{ cookieAuth: [] }], responses: { 200: { description: "Dashboard data" }, ...errorResponses } } },
  "/api/v1/dashboard/hospital": { get: { tags: ["Dashboard"], summary: "Hospital dashboard", security: [{ cookieAuth: [] }], responses: { 200: { description: "Hospital dashboard data" }, ...errorResponses } } },
};

export const openapiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Cruor API",
    version: "1.0.0",
    description: "API documentation for the Cruor blood donation platform.",
  },
  servers: [
    { url: "http://localhost:3000", description: "Local development" },
    { url: "https://api.cruor.example.com", description: "Production" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "accessToken",
      },
    },
    schemas,
  },
  paths,
};