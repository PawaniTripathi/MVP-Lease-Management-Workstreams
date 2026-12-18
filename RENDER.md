# Northstar on Render

[Set up the render-northstar branch on Render](https://render.com/deploy?repo=https://github.com/PawaniTripathi/MVP-Lease-Management-Workstreams/tree/render-northstar)

The blueprint uses a free web service with manual deployments. Open the link once to create it. For later releases, use the existing service's Manual Deploy action. Render runs the FastAPI backend and UI together.

## Configuration

Enter these values only in Render's environment settings. Do not upload your development .env file.

- NORTHSTAR_PASSWORD is a new, randomly generated login password with at least 16 ASCII characters. Use the username northstar.
- SNOWFLAKE_ACCOUNT is the Snowflake account identifier.
- SNOWFLAKE_USER and SNOWFLAKE_PASSWORD are for a dedicated, least-privileged login with ROLE_WS4_AGENTS and access to WH_WORKPLACE_APP_XS in WORKPLACE_DEV. Do not use an administrator account. Confirm that your Snowflake policy permits this authentication method before deployment.
- GEMINI_API_KEY is the provider key. GROQ_API_KEY is optional for fallback. Set GEMINI_MODEL or GROQ_MODEL if your account needs a different model.

## Verify the service

Open /healthz and check for an OK response. The landing page at / and its local SQL example are public. Open /assistant in a private window and check that login is required. Run a data freshness question and check the source timestamps. A healthy web server alone does not verify Snowflake or the model provider.

Everyone who knows the shared login uses the same Snowflake identity. This configuration is for a trusted demo group only. For separate user entitlements, add individual sign-in and server-side role mapping before broader rollout. Model and warehouse usage may incur charges. Do not disable NORTHSTAR_HOSTED or use the unrestricted local preview on a public network.
