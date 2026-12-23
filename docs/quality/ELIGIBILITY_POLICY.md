# Donor Eligibility Policy

This document states the eligibility rules implemented by the Cruor backend.
Rules are evaluated server-side in `apps/api/src/modules/eligibility`.

## Donation interval rules
- Whole blood: 90 days between donations.
- Plasma: 28 days.
- Platelets: 14 days.
- Double red cells: 112 days.
Source: WHO blood donor selection guidelines and national blood transfusion standards.

## Health screening rules
- Donor must weigh at least 50 kg.
- Donor must not have a fever at the time of donation.
- Donor must not be taking medication without medical clearance.
- Pregnant donors are temporarily deferred.
- Recent travel requires additional screening.
- Donors must wait at least 6 months after a tattoo or piercing.
- Donors must wait at least 6 months after surgery, until fully recovered.

## Booking rule
- A donor who is not eligible by the rules above cannot book a donation appointment.
- The API returns a 400 response with the reason(s).

## Notes
- Eligibility is calculated from actual database records (donations, blood units, health screenings).
- Frontend displays the backend result; it does not define its own medical rules.
