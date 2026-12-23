# Business invariants

These rules must always be true. Each rule lists where the code enforces it and
which test protects it.

| Invariant | Expected behaviour | Enforcement | Tests |
|---|---|---|---|
| Appointment | No conflicting active booking | `bookAppointmentService` checks one active appointment per donor and one active booking per hospital slot inside a `Serializable` transaction. | `appointments.test.js`, `transactions.test.js` |
| Campaign | Capacity cannot be exceeded | `registerCampaignService` counts `REGISTERED` rows and inserts inside a `Serializable` transaction. `updateCampaignService` rejects a target below the current registrations. | `campaigns.test.js`, `transactions.test.js`, `invariants.test.js` |
| Donation | One valid donation produces consistent records | `donationAppointmentService` and `donationCampaignService` write the donation, the blood unit, and the appointment or registration status in one transaction. Database unique keys block duplicate donations. | `donations.test.js`, `transactions.test.js`, `invariants.test.js` |
| Inventory | A unit cannot be allocated twice | Units are reserved with a status guard (`AVAILABLE` → `RESERVED`) inside a transaction. A losing request gets a conflict. | `transactions.test.js` |
| Expiry | Expired units cannot be allocated | Allocation queries require `expirationDate >= start of today`. Overdue available units are marked `EXPIRED` on inventory read. | `blood-units.test.js` |
| Transfer | Only valid state transitions are permitted | `bloodTransfer.transitions.js` defines the lifecycle. Status changes use a transaction with a current-status guard. Only `PENDING` transfers can be cancelled. | `blood-transfers.test.js`, `transactions.test.js` |
| Authorization | A hospital cannot modify another hospital's resources | Every hospital route checks ownership before a write. Transfers, requests, offers, appointments, campaigns, and blood units return 403 or 404 for other hospitals. | `appointments.test.js`, `campaigns.test.js`, `blood-requests.test.js`, `offers.test.js`, `blood-transfers.test.js`, `blood-units.test.js`, `invariants.test.js` |

## Notes

- Status fields are strings for some models and enums for transfers and
  notifications. The allowed status transitions live in the service layer.
- Final request states (`FULFILLED`, `CANCELLED`, `FAILED`) cannot change.
- Final transfer states (`COMPLETED`, `CANCELLED`) cannot change.
- A cancelled transfer releases its reserved units and reopens its request.
- A completed transfer moves the linked units to the destination hospital.
