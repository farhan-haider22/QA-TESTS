# QA-Tests

Playwright tests written by Claude Code from AI SDET guidelines, one folder per ticket (`tests/<KEY>/`).
GitHub Actions runs them on every push to `main`; results go to Allure TestOps.

## Test a ticket

In Claude Code, in this repo (needs the `ai-sdet`, `playwright` and tracker MCPs):

```text
/test MIAMIBIKES-293 https://app.crm.bike
```

## Local

```bash
npm install
npx playwright install chromium
cp .env.example .env   # set BASE_URL
npm test           # local only
npm run testops    # run and upload to Allure TestOps (needs allurectl and the ALLURE_* values in .env)
```

## GitHub settings

| Name | Kind | Value |
| --- | --- | --- |
| `BASE_URL` | variable | App under test |
| `ALLURE_ENDPOINT` | variable | TestOps URL |
| `ALLURE_PROJECT_ID` | variable | TestOps project id |
| `ALLURE_TOKEN` | secret | TestOps API token |
