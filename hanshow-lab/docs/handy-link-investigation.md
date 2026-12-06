# Handy Link server investigation

## What is known from the owner's observations

- The iOS app has a Config page with a single server URL field.
- The normal sign-in screen asks for a username and password.
- A test using a reserved, non-routable documentation IP returned: "Unable to access. Please check your network."
- That error is consistent with an unreachable host, but does not reveal the API path or prove the app's expected authentication scheme.

## What is not yet known

- Whether the URL is a base URL, a specific API endpoint, or a tenant-specific service URL.
- Whether the app expects HTTPS only, a particular certificate chain, or a specific response format.
- Which login endpoint, token format, headers, or API version it uses.
- Whether a self-hosted server is supported at all.

## Safe discovery procedure

1. Record the exact Handy Link version from the iOS App Store.
2. Inspect the Config page and record any help text, placeholders, or validation messages.
3. Obtain the official Handy Link integration guide or API specification from Hanshow support.
4. If Hanshow provides a sandbox, use only that authorised environment.
5. Once the documented contract is available, implement the documented endpoints and test with a non-production account.
6. Keep the server bound to the local network during development. Do not configure router port forwarding.

## Why this repository does not fake a login API

A made-up `/login` endpoint can make a browser demo look convincing while the real app rejects it. This project therefore includes a clearly labelled mock diagnostic service, not a fabricated Handy Link clone.

## Questions for Hanshow

- Is Handy Link available for individual/independent ESL development?
- What exact URL format belongs in Config?
- Is there an official API/SDK or sandbox for authentication and ESL operations?
- Can the Nebular 346Y-N be commissioned without a Hanshow gateway?
- Which supported radio hardware is required for label updates?
