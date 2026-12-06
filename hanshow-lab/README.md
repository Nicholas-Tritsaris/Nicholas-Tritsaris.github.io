# Hanshow Nebular 346Y-N Lab

An independent research workspace for a personally owned Hanshow Nebular 346Y-N electronic shelf label.

## Important status

This repository is a **development scaffold**, not a verified replacement for Hanshow's production ESL platform and not a confirmed Handy Link-compatible server. The exact Handy Link Config URL contract, authentication endpoints, and the label's radio protocol still need to be identified from authorised documentation or controlled testing.

Do not enter guessed production server URLs, expose an unfinished service to the public internet, or assume that a successful HTTP health check means Handy Link can sign in.

## Project layout

- `index.html` — school-accessible project notes and setup checklist.
- `server/` — local FastAPI diagnostic service. Its demo login is deliberately labelled as a mock and does not claim Handy Link compatibility.
- `docs/handy-link-investigation.md` — investigation plan for the app's URL and login behaviour.
- `docs/label-communication.md` — known boundaries and safe next steps for label communication.

## Local setup on Windows 11

1. Install Python 3.11 or newer.
2. Open PowerShell in the `hanshow-lab` folder.
3. Create a virtual environment:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r server\requirements.txt
   ```

4. Start the diagnostic service:

   ```powershell
   uvicorn server.app:app --host 0.0.0.0 --port 8080
   ```

5. On the Lenovo, open `http://127.0.0.1:8080/health`.
6. On an iPhone on the same Wi-Fi, open `http://LENOVO-LAN-IP:8080/health`.

This is plain HTTP for local diagnostics only. It is **not** a URL to enter in Handy Link unless its documented configuration explicitly permits HTTP and the expected API has been implemented.

## Network notes

- Use the laptop's current private IPv4 address (usually in a private LAN range) only while the phone and laptop share the same trusted Wi-Fi.
- Do not use a reserved documentation IP such as `192.0.2.1`; it is not a real server.
- Do not port-forward this development server from your router.
- For remote access, use a properly authenticated HTTPS deployment only after the API contract is known. A public GitHub Pages site can host these notes, but it cannot run this Python backend.

## Next research milestone

Identify the exact Handy Link app version and obtain the official integration/API specification or a permitted test environment. Then implement only the endpoints and authentication flow actually documented. No undocumented endpoints or proprietary protocol details are fabricated here.
