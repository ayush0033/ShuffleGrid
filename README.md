# ShuffleGrid

ShuffleGrid is a frontend-only Shuffle operations console. There is no ShuffleGrid backend, Docker setup, database, or account system. The Shuffle API key is held in React memory in the current browser tab and requests go directly from the browser to the connected Shuffle instance.

## Start the app

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and paste your Shuffle API key. Global Shuffle Cloud is the default; region, custom instance URL, and organization ID are under Advanced options. The app discovers accessible organizations and paginated child orgs, then loads workflows, apps, notifications, environments, paginated execution search, organization statistics, and Shuffle health data. Selecting a parent loads its child org data; selecting a child scopes the app to that tenant. The API key and selected org stay in this tab's `sessionStorage` across refreshes and are cleared by Log out or when the tab session ends.

The current Shuffle Cloud API allows browser CORS requests from local web origins; this was checked with an OPTIONS preflight on `https://shuffler.io/api/v1/orgs`. Custom/on-prem instances must also allow the ShuffleGrid app origin in their CORS configuration. If the browser reports `Failed to fetch`, check that setting and the instance URL.

## Live data behavior

- The connection flow reads organizations and child orgs, workflows, apps, notifications, environments, paginated execution search, organization stats, and health endpoints directly from Shuffle. The dashboard numbers and charts are calculated only from those returned records.
- Workflow run uses the documented execute API and polls the documented streams/results API. Its temporary authorization value remains in memory only.
- Workflow links open the matching connected Shuffle instance and workflow ID. Workflow nodes can be estimated in the App run calculator; it separates trigger nodes from app action nodes and shows daily and 30-day estimates.
- The calculator also includes an AI Agent token estimate. Agent-action count and average input/output tokens are editable planning assumptions; actual Shuffle/model token consumption is not inferred from workflow node definitions.
- Notifications show read/unread totals only when Shuffle includes a read-state field. Records without one are counted separately as unknown.
- Health view uses `/health`, `/health/stats`, and `/health/executions/live` responses.
- Organization listings and customer context come from accessible Shuffle parent and child orgs. Unrelated incident, asset, vulnerability, audit, and connection navigation is not included in this Shuffle-only frontend.
- Use the theme selector for dark, light, or system appearance.
- No request is proxied or sent to ShuffleGrid servers. Shuffle credentials are not written to `localStorage` or cookies. The tab-scoped session copy is not end-to-end encrypted; see the [security model](docs/security-model.md).
- Remote Shuffle URLs must use HTTPS. HTTP is accepted only for local development endpoints.

See [Shuffle endpoint map](docs/shuffle-integration.md), [page plan](docs/phase-plan.md), and [security and data behavior](docs/security-model.md).
