# QA-Tests

Playwright tests written by Claude Code from AI_QA guidelines, one folder per ticket (`tests/<KEY>/`).
GitHub Actions runs them on every push to `main`; results go to Allure TestOps.

## Local

```bash
npm install
npx playwright install chromium
cp .env.example .env   # set BASE_URL
npm test
```

## GitHub settings

| Name | Kind | Value |
| --- | --- | --- |
| `BASE_URL` | variable | App under test |
| `ALLURE_ENDPOINT` | variable | TestOps URL |
| `ALLURE_PROJECT_ID` | variable | TestOps project id |
| `ALLURE_TOKEN` | secret | TestOps API token |
