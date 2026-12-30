# Golden-file tests

These tests check that every PDF generator still prints the same text in the same places.

## Setup

Copy the blank forms and the app font into `public/` (they are not in the repository):

    public/forms/*.pdf
    public/fonts/LiberationSans-Regular.ttf

Or point `PUBLIC_DIR` at a folder that contains them. Without them the suite is skipped.

## Workflow

1. Before a refactor, on the known-good code: `npm run test:golden:update`. This writes `snapshots/*.txt`.
2. Commit the snapshots.
3. After any change to a generator or a shared drawing helper: `npm run test:golden`.
4. If a diff is intended (a field was moved on purpose), review it, then run `npm run test:golden:update` and commit the new snapshots.

## Adding a case

Add a fixture to `fixtures.js` and an entry to `GENERATORS` in `generators.test.js`.
Keep fixtures free of photos and signatures. Both depend on image decoding, which makes the output vary by environment.
