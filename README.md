# QA-Tests

Playwright tests written by Claude Code from AI SDET guidelines, one folder per ticket (`tests/<KEY>/`).
This is AI SDET's CI repo. The backend commits each ticket's tests here and starts the workflow for one ticket and one TestOps launch; results go to Allure TestOps. Clients never clone or push here: they get a starter folder from the `ai-sdet` MCP (`/mcp__ai-sdet__setup`).

## Test a ticket

In Claude Code, in this repo (needs the `ai-sdet`, `playwright` and tracker MCPs):

```text
/test MIAMIBIKES-293 https://app.crm.bike
```

## Local

```bash
npm install
npx playwright install chromium
cp .env.example .env   # set BASE_URL and the test login
npm test               # runs locally; nothing is uploaded
```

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
