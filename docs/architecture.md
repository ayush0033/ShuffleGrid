# Architecture

ShuffleGrid is a Next.js frontend that calls Shuffle directly from the browser. `ShuffleProvider` owns the connection, accessible organization names, execution polling keys, and synced resources in React memory. Client-side requests include `Authorization: Bearer <APIKEY>` and, after organization selection, `Org-Id: <ORGID>`. The app loads the accessible organization list, selects the first by default, and supports switching among the organizations returned by Shuffle.

There is no ShuffleGrid API, database, Docker, background worker, server session, or credential persistence. A refresh clears the API key and the user reconnects. This keeps setup simple and avoids placing credentials in browser storage, but means the app is for an operator's local browser session rather than a shared hosted service.

Shuffle must permit the app's origin via CORS. Use an HTTPS Shuffle URL for a deployed HTTPS app; browsers block insecure HTTP requests from secure pages. Custom on-prem instances also need an allowed CORS origin and a browser-reachable address.
