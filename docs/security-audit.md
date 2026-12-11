# Security audit

Method: the `security-audit` skill (OWASP Top 10 + STRIDE), run with Claude Code against the code in this repo. Evidence came from reading the code, `manage.py check --deploy`, `pip-audit`, `npm audit`, and live probes against the running API. Only findings with confidence 8/10 or higher are listed.

**Scope:** `POST /api/symptoms/`, `GET /api/patients/<id>/symptoms/`, `GET /api/patients/<id>/summary/`, Django settings, React client.
**Data class:** health data (symptom descriptions). **Auth model:** none (excluded by the brief).
**Trust boundary:** any internet client → Django API → SQLite.

## Findings

| # | Severity | Category | Location | Finding | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | High (in production) | A01 Broken Access Control / STRIDE: Information Disclosure | all `/api/patients/<id>/…` routes | No authentication: anyone who knows or guesses a patient ID can read that patient's logs, and anyone can write entries for any ID. Probe: a log written under `victim` was readable by an unauthenticated client (`200`). | **Accepted**: the brief excludes authentication. Production needs authenticated sessions and per-patient authorisation. |
| 2 | Medium | A04 Insecure Design / STRIDE: Denial of Service | `POST /api/symptoms/` | No rate limit: 300 rapid submissions from one client were all accepted (`201`). | **Fixed**: `SubmitThrottle` (60/min per IP, `SUBMIT_THROTTLE_RATE`). Tested in `SubmitThrottleTests`. |
| 3 | Medium | A05 Security Misconfiguration | `config/settings.py` | The settings fell back to a public dev `SECRET_KEY` with no safeguard, and had no HTTPS/HSTS/secure-cookie settings. `check --deploy` flagged W004, W008, W009, W012, W016, W018. | **Fixed**: with `DJANGO_DEBUG` off the app refuses to start on the dev key, and enables SSL redirect, HSTS and secure cookies. |

## OWASP Top 10

| Category | Result | Evidence |
| --- | --- | --- |
| A01 Broken Access Control | **Fail (accepted)** | Finding 1 |
| A02 Cryptographic Failures | N/A | No credentials stored; TLS is a deployment concern (finding 3 settings) |
| A03 Injection | Pass | Django ORM only (parameterised). Probe `/api/patients/a' OR 1=1--/symptoms/` → `400` (ID regex). React renders descriptions as text; tested in `SymptomTable.test.jsx` |
| A04 Insecure Design | Fixed | Finding 2 |
| A05 Security Misconfiguration | Fixed | Finding 3. Errors are uniform JSON; no stack traces when `DEBUG` is off |
| A06 Vulnerable Components | Pass | `pip-audit`: none found. `npm audit`: 0 vulnerabilities |
| A07 Auth Failures | N/A | No auth. JSON-only parser and no session auth means no CSRF surface |
| A08 Software Integrity | Pass | Dependencies pinned by `package-lock.json`; Python ranges bounded in `requirements.txt` |
| A09 Logging Failures | Partial | Django request logging only; no audit trail (no auth to attribute actions to) |
| A10 SSRF | N/A | The server makes no outbound requests |

## STRIDE (client → API)

- **Spoofing:** possible, because there is no auth (finding 1).
- **Tampering:** input is validated at the serializer, model and database layers; the timestamp is server-owned.
- **Repudiation:** no audit log; acceptable without identities.
- **Information disclosure:** finding 1. Error responses do not leak internals.
- **Denial of service:** write throttle added (finding 2). Request bodies are capped by Django's default `DATA_UPLOAD_MAX_MEMORY_SIZE`, and descriptions are limited to 500 characters (a 2 MB body probe returned `400`).
- **Elevation of privilege:** no privilege levels exist. The Django admin is not exposed to API clients but should be disabled or protected in production.

## Not checked

Browser-level security headers (CSP), running behind a real TLS proxy, and the admin site's hardening.

## Addendum: AI summary endpoint

Re-reviewed after adding `POST /api/patients/<id>/ai-summary/` (Gemini).

| Concern | Control |
| --- | --- |
| Secret handling (A02/A05) | `GEMINI_API_KEY` read from the environment / git-ignored `backend/.env`; sent in a header, never in the URL; never logged (only the exception type is logged). Verified the key does not appear in git history. |
| Cost abuse / DoS (A04) | Separate `AiSummaryThrottle` (10/min per IP) and a 20 s upstream timeout. Tested. |
| Data minimisation (A01, privacy) | Prompt has no patient ID (tested). Only dates, severities, symptom text and aggregates leave the server. |
| Prompt injection (A03-style) | Symptom text is collapsed to one line, truncated to 200 chars, capped at the 30 most recent entries, delimited as data; system instruction says to ignore instructions inside it. Output is rendered by React as plain text. Residual risk: a model can still be steered, but it has no tools or data access to abuse. |
| Availability | Any failure falls back to a template summary. |
| Residual | Health data does go to a third-party API; production use would need a data-processing agreement and consent. Demo data is synthetic. |
