# End-to-end workflow tests

The end-to-end tests call the real API against the dedicated test database.
They do not open a browser.

## Run

```bash
npm run test:e2e
```

The suite is in `test/e2e/workflows.test.js` and uses the same test database
guard as the integration tests.

## Covered workflows

1. Donor registration and login → appointment booking → hospital confirms →
   hospital records the donation → donor history and hospital inventory update.
2. Donor registers for a campaign → hospital records the donation →
   registration becomes `COMPLETED` → inventory gains one unit.
3. Request → offer → transfer:
   hospital B offers units, hospital A selects the offer, the transfer moves
   through `DISPATCHED`, `RECEIVED`, and `COMPLETED`. Source stock drops,
   destination stock rises, and the request becomes `FULFILLED`.

## Not covered

- Browser UI clicks and screens.
- Mobile layout.

Add Playwright later if full browser automation is needed.
