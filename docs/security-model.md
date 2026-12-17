# Security and data behavior

- The API key is held in the current tab's `sessionStorage` so a refresh restores the same Shuffle connection. It is removed on logout and is scoped to the browser tab session; it is not written to `localStorage`, cookies, or a database.
- The browser sends each Shuffle API request to this app's same-origin Next.js proxy over HTTPS. The proxy forwards it to the fixed upstream `https://shuffler.io`, passing the API key through in the Authorization header without storing it.
- The key is available to browser JavaScript and to the app server while each request is forwarded. `sessionStorage` is accessible to scripts running in this origin; a server proxy does not provide end-to-end encryption or hide the key from the user or hosting provider.
- The proxy accepts only API v1/v2 paths and has no caller-controlled upstream host, preventing it from being used to reach arbitrary network destinations.
- The app does not enforce server-side authorization policy for Shuffle actions. Use an appropriately scoped Shuffle key and review workflows before running them.
- Execution authorization values needed for polling stay in in-memory React state and are discarded when the page reloads or the user clears the connection.
- The interface displays only records returned by Shuffle. Views without a connected Shuffle data source remain empty and are labeled accordingly.
- This build has no shared tenant database or server-enforced customer portal. The organization list reflects Shuffle organizations accessible to the connected API key.
