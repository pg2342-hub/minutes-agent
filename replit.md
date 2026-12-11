# Minutes (notes for Replit's Agent)

- This app deploys GitHub's `main` branch (see `.replit`). Do not edit code in this workspace; changes are made in the GitHub repo.
- Secrets the app reads: `ANTHROPIC_API_KEY`, `NOTION_OAUTH_CLIENT_ID`, `NOTION_OAUTH_CLIENT_SECRET`, `MINUTES_SECRET` (32+ random characters), `BASE_URL` (`https://minutes-notion-agent.replit.app`). `DATABASE_URL` comes from Replit's Postgres.
- The server creates its tables on start (`sql/schema.sql`). Health check: `/healthz`.
