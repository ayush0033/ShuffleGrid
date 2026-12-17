# Shuffle endpoint map

This client follows the current [Shuffle API documentation](https://shuffler.io/docs/API). The browser uses `{instance}/api/v1`, Bearer API-key authentication, and an optional `Org-Id` header. These documented endpoints are called directly from the app:

| Feature | Method and path | When called |
|---|---|---|
| Accessible organizations | `GET /api/v1/orgs` | Connect; discovers orgs available to the API key |
| Child organizations | `GET /api/v1/orgs/{org_id}/suborgs?cursor=...` | Connect; follows cursors and builds the selectable tenant tree |
| Workflows | `GET /api/v1/workflows` with `truncate: false` | Initial resource load per selected tenant and descendants; retries without optional header if CORS rejects it |
| Workflow definition | `GET /api/v1/workflows/{workflow_id}` | Loads full action nodes for workflow detail/run estimation when list response omits nodes |
| Apps | `GET /api/v1/apps` | Initial resource load for each org in selected org tree |
| Notifications | `GET /api/v1/notifications` | Initial resource load for each org in selected org tree |
| Mark notification read | `GET /api/v1/notifications/{notification_id}/markasread` | User selects one or more notifications; bulk action calls the documented single-record endpoint for each selected item |
| Runtime environments | `GET /api/v1/getenvironments` | Initial resource load for each org in selected org tree |
| Execution search | `POST /api/v1/workflows/search` | Follows cursor pages; parent org requests `suborg_runs: true`, with per-org fallback |
| Workflow execution history | `GET /api/v1/workflows/{workflow_id}/executions?top=100` | Fallback to find the run record for a workflow execution |
| Historical execution log | `GET /api/v1/workflows/search/{execution_id}` | Fallback when a run was not started in this browser session and has no in-memory stream authorization |
| Organization usage | `GET /api/v1/orgs/{org_id}/stats` | Initial load for each org in selected org tree |
| Instance readiness | `GET /api/v1/health` | Initial load and Health page |
| Health operations stats | `GET /api/v1/health/stats?after=...&before=...` | Initial load for the most recent 30 days |
| Live execution stats | `GET /api/v1/health/executions/live?mode=...` | Initial 24-hour load; Health page supports 1h, 24h, 7d and 30d |
| Execute workflow | `POST /api/v1/workflows/{workflow_id}/execute` | Explicit user action, scoped to the workflow's organization |
| Poll execution | `POST /api/v1/streams/results` | While a just-started run is monitored in its organization |

Shuffle documents the workflow execution request with `execution_argument` and optional `start`, and the response may include an authorization value used in the body of the streams/results request. The app keeps that value in memory only. It does not call workflow save/delete or other destructive APIs.

ShuffleGrid forwards API calls through its same-origin Next.js proxy to `https://shuffler.io`, so browser CORS configuration is not required. The proxy forwards only the headers used by the app and accepts only API v1/v2 paths. The optional workflow `truncate` header is omitted for endpoint compatibility. Exact response shapes can vary by Shuffle version, so the client tolerates common list wrappers and surfaces errors for unsupported endpoints.
