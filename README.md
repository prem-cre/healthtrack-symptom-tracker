# HealthTrack – Patient Symptom Tracker

A small full-stack app where a patient logs symptoms (description + severity 1–10), sees them in a table and a trend chart, and gets a short summary they can show their doctor.

- **Backend:** Python 3 · Django · Django REST Framework · SQLite · scikit-learn · Google Gemini API
- **Frontend:** React 19 · Vite · Recharts
- **Tests:** Django test runner (68) · Vitest + Testing Library (42)

## Requirements coverage

| Brief requirement | Priority | Where it lives | Tests |
| --- | --- | --- | --- |
| Data model: patient ID, description, severity 1–10, timestamp | Must | `backend/symptoms/models.py` (field validators + DB `CheckConstraint`) | `test_models.py` |
| Submit endpoint; reject empty description and severity outside 1–10 | Must | `POST /api/symptoms/` → `views.SymptomCreateView`, `serializers.py` | `test_api_submit.py` |
| Retrieve all logs for a patient, sorted by timestamp | Must | `GET /api/patients/<id>/symptoms/` → `views.PatientSymptomListView` | `test_api_retrieve.py` |
| Front end: enter symptoms, view them in a table | Should | `SymptomForm.jsx`, `SymptomTable.jsx` | `SymptomForm.test.jsx`, `SymptomTable.test.jsx` |
| Front-end error handling for failed submissions (e.g. network) | Should | `api/client.js` (typed `ApiError`), `SymptomForm.jsx` (banner + Retry, input kept) | `client.test.js`, `SymptomForm.test.jsx` |
| Line chart of severity over time | Could | `SeverityChart.jsx` | – (no automated test; not yet checked visually in a browser) |
| Insights for providers | Brief intro | `GET /api/patients/<id>/summary/`, `insights.py`, `SummaryCards.jsx` | `test_insights.py` |
| **Extra:** ML severity forecast + spike detection | AI/ML | `GET /api/patients/<id>/forecast/`, `ml.py`, `InsightsCard.jsx`, chart overlay | `test_ml.py`, `ml-ai.test.jsx` |
| **Extra:** AI-written summary for the doctor | AI/ML | `POST /api/patients/<id>/ai-summary/`, `ai_summary.py`, `AiSummaryCard.jsx` | `test_ai_summary.py`, `ml-ai.test.jsx` |

Out of scope per the brief: authentication, deployment, external health-system integration.

## Run it locally

Requires Python 3.12+ and Node 20+.

```bash
# 1. Backend (terminal 1)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo        # optional: two weeks of sample data for "demo-patient"
python manage.py load_ml_demo     # optional: 28-day dummy dataset for the ML demo (patient "ml-demo")
cp .env.example .env              # optional: add GEMINI_API_KEY for the AI summary
python manage.py runserver        # http://127.0.0.1:8000

# 2. Frontend (terminal 2)
cd frontend
npm install
npm run dev                       # http://localhost:5173 (proxies /api to Django)
```

Open http://localhost:5173. The default patient is `demo-patient`; change it with the Patient ID box in the header. Type `ml-demo` to see the forecast and spike detection on the dummy dataset. The AI summary works without a key too, falling back to a template paragraph.

### Run the tests

```bash
cd backend  && source .venv/bin/activate && python manage.py test
cd frontend && npm test
```

### Configuration

All optional; defaults work for local development. Never commit real values.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | insecure dev key | Set to a random value outside local dev |
| `DJANGO_DEBUG` | `1` | Set `0` in any real deployment |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated |
| `CORS_ALLOWED_ORIGINS` | Vite dev origins | Comma-separated |
| `VITE_API_URL` | empty (same origin via proxy) | API base URL for the frontend |
| `GEMINI_API_KEY` | empty | Enables the Gemini-written summary. Put it in `backend/.env` (git-ignored), never in code |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model used for the summary |
| `SUBMIT_THROTTLE_RATE` / `AI_THROTTLE_RATE` | `60/min` / `10/min` | Per-IP rate limits |

## API

| Method & path | Purpose | Success |
| --- | --- | --- |
| `POST /api/symptoms/` | Body: `{"patient_id","description","severity"}` | `201` + the saved entry |
| `GET /api/patients/<id>/symptoms/` | Logs oldest → newest; `?order=desc` reverses | `200` + array (empty if none) |
| `GET /api/patients/<id>/summary/` | count, average/min/max/latest severity, trend, top symptoms | `200` |
| `GET /api/patients/<id>/forecast/` | 3-day severity forecast, slope, flagged spikes; `status: insufficient_data` when too few entries | `200` |
| `POST /api/patients/<id>/ai-summary/` | Doctor-ready paragraph: `{summary, source: "gemini"\|"fallback", disclaimer}` | `200` (`400` if no logs) |

Every error has one shape, so the UI handles them uniformly:

```json
{ "error": { "message": "Please fix the highlighted fields.",
             "fields": { "severity": ["Severity must be at most 10."] } } }
```

## Key decisions and trade-offs

- **Validation in three layers.** The serializer is the source of truth for API input. The model has field validators, and a database `CheckConstraint` rejects bad severity even if someone bypasses the API (admin, shell, bulk insert). The frontend mirrors the rules only for instant feedback; it is never trusted.
- **Strict severity.** `"5"`, `5.5` and `true` are rejected instead of coerced. For health data, rejecting ambiguous input is safer than guessing.
- **Server-owned timestamp.** Clients cannot back- or forward-date entries, which keeps the timeline trustworthy. Trade-off: no back-filling of past symptoms. That would be a natural next feature.
- **No auth, by design.** The brief excludes it, so `patient_id` is a validated string and the header box stands in for "who am I". A real system would derive the patient from the session and enforce that they can only read their own logs.
- **Unknown patient → `200 []`.** "Nothing logged yet" is a normal state, not an error. Invalid IDs return `400`.
- **Insights as pure functions** (`insights.py`) over plain data, so the trend logic is unit-tested without a database. Trend compares the average of the older half of entries with the newer half (threshold 0.5), and needs at least 4 entries; it's a simple heuristic, not clinical advice.
- **Typed client errors** (`network | timeout | validation | server`) let the form keep the user's input and offer **Retry** for transient failures, while field errors appear next to the field.
- **Stale-response guard** in `useSymptoms`: switching patients mid-request can't overwrite the new patient's data with the old response.
- **SQLite** keeps setup to zero config; Django makes swapping to Postgres a settings change.
- **XSS:** descriptions are stored verbatim and rendered as text by React, so HTML in a description is inert (covered by a test).

## ML and AI features

**Forecast and spike detection (`ml.py`, scikit-learn).** A linear regression of severity against time is extended 3 days ahead (clipped to 1-10). An `IsolationForest` over `[severity, jump vs. the last 3 entries]` flags entries that are unusual *for that patient*; only upward outliers at least 2 points above the patient's average are kept, so a sudden improvement or small wobble is not reported. It needs 5 entries for a forecast and 8 for spikes, and below that the API says `insufficient_data` instead of guessing. Everything runs locally, is deterministic (`random_state=42`), and needs no key. `contamination=0.15` was chosen by trying 0.1/0.15/0.2 on synthetic patterns: 0.1 missed real spikes. Trade-off: a straight line cannot model seasonality or recovery curves; with a few dozen self-reported points that simplicity is deliberate and explainable to a clinician.

**Doctor summary (`ai_summary.py`, Google Gemini).** The prompt contains only dates, severities, symptom text and aggregate stats, never the patient ID. Symptom text is untrusted, so it is whitespace-collapsed, truncated, wrapped in a data block, and the system instruction tells the model to treat it as data, never diagnose, and avoid advice. Any failure (no key, timeout, quota, bad response) returns a deterministic template summary labelled "Basic summary", so the app never breaks. The call is a `POST` with a tight rate limit because it is billable. The key is read from the environment and is git-ignored; tests mock the network and clear the key, so the suite never calls Gemini.

**Dummy dataset:** `backend/symptoms/data/ml_demo_dataset.csv` (28 daily entries, slow upward drift, three planted migraine spikes), loaded by `load_ml_demo`.

## Security

Audited with the `security-audit` skill (OWASP Top 10 + STRIDE); full report in [docs/security-audit.md](docs/security-audit.md). The AI endpoint adds its own controls (separate tight rate limit, patient ID never sent to the model, key only in a git-ignored env file, prompt-injection hardening). Fixed as a result of the audit: write rate limiting, and settings that fail closed outside development (the app refuses to start on the dev secret key when `DJANGO_DEBUG` is off). Known and accepted limitation: with no authentication (excluded by the brief), anyone who knows a patient ID can read or write that patient's log.

## Project layout

```
backend/
  config/            Django settings and root URLs
  symptoms/
    models.py        SymptomLog + constraints
    serializers.py   Input validation (strict integer, trimmed text, ID pattern)
    views.py         Thin API views
    insights.py      Pure summary / trend logic
    exceptions.py    Uniform JSON error shape
    tests/           Model, API and insights tests
frontend/src/
  api/client.js      fetch wrapper + ApiError kinds
  hooks/useSymptoms  loading, refresh, stale-response guard
  components/        Form, Table, Chart, SummaryCards, Banner, PatientPicker
  utils/             formatting, validation
  __tests__/         Vitest suites
```

## AI usage

**Tools:** Claude Code (Anthropic's CLI) was the only AI tool. The session ran on Claude Haiku 5.5 and later Claude Sonnet 5.5. Two Claude Code skills were invoked: a personal `kalpi-push-commit` skill for every commit and push, and `security-audit` (OWASP Top 10 + STRIDE), run once the app was working. It found two issues that I then fixed (see Security).

**How I worked** (a simple plan → design → build → test flow, applied by prompting rather than through dedicated process skills):

1. **Plan:** I gave the assessment brief and its scoring weights to Claude and had it restate the requirements. We chose the stack (Django backend as I specified; React + Vite frontend) and agreed the build would be incremental, small commits.
2. **Design:** the data model, API contract, uniform error shape and validation layering were decided before the views and UI were written.
3. **Build:** Claude generated the backend and frontend in small modules, one commit per module.
4. **Test:** Claude wrote the test suites **after** the implementation (not test-first). The tests were then run and sanity-checked as described below.

**What AI touched:** essentially all of the code, the tests, and this README's first draft. The app itself also uses AI as a product feature: scikit-learn for forecasting/spike detection and Google Gemini for the summary paragraph (see ML and AI features).

**What was verified or changed afterwards**
- Ran the full suites: 68 backend and 42 frontend tests pass.
- Smoke-tested the running stack: submit (valid and invalid), list, and summary through the Vite proxy using `curl`.
- Caught and fixed a wrong test expectation (the trend threshold is inclusive at 0.5; the original test assumed otherwise), and corrected an error in my first push that committed that failing test before it was fixed.
- Mutation-checked the frontend validator by temporarily loosening the severity bound and confirming a test failed.
- Tightened the generated code in places: strict integer parsing instead of DRF's lenient default, a DB-level constraint, server-owned timestamps, and a stale-response guard for patient switching.
- Called the real Gemini API once with the demo dataset and checked the paragraph against the data (it correctly named the three spike dates and severities); all automated tests mock the model.
- Tuned the spike detector after the first version missed 2 of 3 planted spikes and flagged a harmless 4-vs-5 wobble.
- Not done: the chart and overall UI polish were checked only for building cleanly and via API calls, not exhaustively in multiple browsers.

<!-- TODO(Prem): add a line on what you personally reviewed or changed. -->
