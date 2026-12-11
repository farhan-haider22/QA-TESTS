# QA-Tests

Playwright tests in Python (pytest), written by Claude Code from AI SDET guidelines, one folder per ticket (`tests/<KEY>/`).
This is AI SDET's CI repo. The backend commits each ticket's tests here and starts the workflow for one ticket and one TestOps launch; results go to Allure TestOps, each test with its video, its trace and a screenshot of every step. Clients never clone or push here: they get a starter folder from the `ai-sdet` MCP (`/mcp__ai-sdet__setup`).

## Test a ticket

In Claude Code, in this repo (needs the `ai-sdet`, `playwright` and tracker MCPs):

```text
/test MIAMIBIKES-293 https://app.crm.bike
```

## Local

```bash
python -m venv .venv                     # then activate it
pip install -r requirements.txt
python -m playwright install chromium
cp .env.example .env                     # set BASE_URL and the test login
python -m pytest tests/<KEY>             # runs locally; nothing is uploaded, no evidence is recorded
```

## What is AI SDET's here

`conftest.py`, `pytest.ini` and `requirements.txt` are copies of the starter files AI SDET gives clients (`qa_product/testcode/starter/` in the backend). Do not change them here without changing them there: a test that passes on a client's machine must behave the same in CI.

In CI the evidence is switched on by the workflow's command line (`--video on --tracing on --screenshot on`), and `conftest.py` puts it on each test's TestOps result. A ticket folder may not hold its own `conftest.py`.

## GitHub settings (repo owner only)

CI uploads results to Allure TestOps with these. They never go in `.env` or to clients.

| Name | Kind | Value |
| --- | --- | --- |
| `BASE_URL` | variable | App under test |
| `ALLURE_ENDPOINT` | variable | TestOps URL |
| `ALLURE_PROJECT_ID` | variable | TestOps project id |
| `ALLURE_TOKEN` | secret | TestOps API token (an upload-only user) |
| `TEST_USER_EMAIL` | secret | App test login |
| `TEST_USER_PASSWORD` | secret | App test password |

A trace records the sign-in request, so use a test account that has no real data or rights.
