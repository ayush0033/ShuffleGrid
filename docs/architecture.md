# Architecture

ShuffleGrid is a Next.js app whose browser calls a same-origin API route. That route forwards Shuffle API v1 and v2 requests to the fixed upstream `https://shuffler.io`. `ShuffleProvider` owns the connection, accessible organization names, execution polling keys, and synced resources in React memory. Requests include `Authorization: Bearer <APIKEY>` and, after organization selection, `Org-Id: <ORGID>`. The app loads the accessible organization list, selects the first by default, and supports switching among the organizations returned by Shuffle.

The API proxy is stateless: it forwards each request and does not persist credentials or create a server session. There is no database or background worker. The browser keeps the API key in tab-scoped `sessionStorage` so refresh restores the connection; logging out or ending the tab session clears it.

The browser talks to the app's same-origin proxy, so Shuffle does not need to allow the app's Vercel origin through CORS. The proxy is restricted to `https://shuffler.io` and API v1/v2 paths.
