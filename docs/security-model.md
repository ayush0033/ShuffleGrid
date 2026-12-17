# Security and data behavior

- The API key is held in the current tab's `sessionStorage` so a refresh restores the same Shuffle connection. It is removed on logout and is scoped to the browser tab session; it is not written to `localStorage`, cookies, or a ShuffleGrid server.
- Remote Shuffle URLs must use HTTPS (HTTP is accepted only for localhost), so the API key is carried over TLS between the browser and Shuffle.
- This frontend-only architecture does not provide end-to-end encryption at rest. The key must be available to browser JavaScript to make direct API calls, and `sessionStorage` is accessible to scripts running in this origin. A backend or user-held secret would be needed to protect a persisted key from the client itself.
- Browser requests go directly to the user-provided Shuffle origin. The browser enforces that origin's CORS policy. Shuffle must allow the ShuffleGrid app origin.
- A browser-only app cannot hide its API key from the person using the browser or enforce server-side policy. Use an appropriately scoped Shuffle key and review workflows before running them.
- Execution authorization values needed for polling stay in in-memory React state and are discarded when the page reloads or the user clears the connection.
- The interface displays only records returned by Shuffle. Views without a connected Shuffle data source remain empty and are labeled accordingly.
- This build has no shared tenant database or server-enforced customer portal. The organization list reflects Shuffle organizations accessible to the connected API key.
