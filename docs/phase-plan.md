# Product page plan

The current build focuses on direct Shuffle operations: connect with an API key, discover and switch among accessible parent/child orgs, load scoped workflows/apps/notifications/environments/execution history/stats, inspect instance health, estimate app runs from workflow nodes, and run/poll workflows. The interface uses a deeper charcoal base with Shuffle orange `#ff8544` accents and dark/light/system themes.

The organization portfolio, workflow library, executions, notifications, usage, app catalog, and health views use data returned by Shuffle. Organization records are not augmented with invented customer metadata. Incident response, asset/vulnerability inventory, audit, and team management are not included in this Shuffle-only frontend. Shared multi-user workspaces, durable customer records, server-enforced tenant isolation, background sync, approval workflows, remediation, SLAs, and customer portals require a backend and are outside this frontend-only setup.
