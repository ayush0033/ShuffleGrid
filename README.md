# ShuffleGrid

ShuffleGrid is a Next.js Shuffle operations console with a small server-side API proxy. It has no database or account system. The Shuffle API key is held in the current browser tab and forwarded with each request through the app server to `https://shuffler.io`; it is not stored by the server.

## Start the app

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and paste your Shuffle API key. You can also visit the public interactive learning guide at `http://localhost:3000/learn` (no login or API key required) to follow step-by-step onboarding tracks for **Shuffle Cloud**, **On-Premises (Docker)**, and **Hybrid (Cloud + Orborus)** through building and testing your first workflow. The app uses Global Shuffle Cloud at `https://shuffler.io`; an optional organization ID is under Advanced options. The app discovers accessible organizations and paginated child orgs, then loads workflows, apps, notifications, environments, paginated execution search, organization statistics, and Shuffle health data. Selecting a parent loads its child org data; selecting a child scopes the app to that tenant. The API key and selected org stay in this tab's `sessionStorage` across refreshes and are cleared by Log out or when the tab session ends.

The browser calls the same-origin ShuffleGrid proxy, which forwards requests to `https://shuffler.io`; browser CORS settings on Shuffle are not needed. The proxy accepts only Shuffle API v1 and v2 paths and does not persist API keys.

## Live data behavior

- The connection flow reads organizations and child orgs, workflows, apps, notifications, environments, paginated execution search, organization stats, and health endpoints from Shuffle through the same-origin server proxy. The dashboard numbers and charts are calculated only from those returned records.
- Workflow run uses the documented execute API and polls the documented streams/results API. Its temporary authorization value remains in memory only.
- Workflow links open the matching connected Shuffle instance and workflow ID. Workflow nodes can be estimated in the App run calculator; it separates trigger nodes from app action nodes and shows daily and 30-day estimates.
- The calculator also includes an AI Agent token estimate. Agent-action count and average input/output tokens are editable planning assumptions; actual Shuffle/model token consumption is not inferred from workflow node definitions.
- Notifications show read/unread totals only when Shuffle includes a read-state field. Records without one are counted separately as unknown.
- Health view uses `/health`, `/health/stats`, and `/health/executions/live` responses.
- Organization listings and customer context come from accessible Shuffle parent and child orgs. Unrelated incident, asset, vulnerability, audit, and connection navigation is not included in this Shuffle-only frontend.
- Use the theme selector for dark, light, or system appearance.
- Shuffle credentials are not written to `localStorage` or cookies. The tab-scoped session copy is not end-to-end encrypted; the API key is transmitted through the app server for each request. See the [security model](docs/security-model.md).

See [Shuffle endpoint map](docs/shuffle-integration.md), [page plan](docs/phase-plan.md), and [security and data behavior](docs/security-model.md).
