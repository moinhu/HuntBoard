# HuntBoard — SDE Job Application Tracker

A full-stack job-hunt dashboard for organizing software engineering applications. Built with vanilla JavaScript, HTML/CSS, Cloudflare Worker ES modules, D1 (SQLite), and Model Context Protocol (MCP).

## Features

- Manage target roles, preferred locations, compensation and daily application goals.
- Track shortlisted, pending, confirmed, blocked and failed submissions separately from interview stages.
- Search and filter jobs; detect potential duplicates by normalized company/role and canonical URL.
- Daily progress reports and CSV export.
- Owner-only authentication and persistent storage; revision checks protect against stale updates.
- MCP tools for reading application status and logging verified outcomes in batches of up to 20. HuntBoard does **not** submit job applications.

## Project structure

```
ui/           Browser dashboard (HTML, CSS and JavaScript)
worker/       Worker API, input validation, access checks, and MCP tools
drizzle/      D1 SQL database migration
scripts/      Build, artifact validation and integration tests
.openai/      Example ChatGPT Sites hosting manifest
```

## Run checks locally

Requirements: Node.js 22.13+ (Node 24 recommended) and Bash.

```sh
npm run build
npm run validate
npm test
```

The tests use an in-memory SQLite database and synthetic records; no external service or personal data is needed.

## Deployment

The original application is hosted with ChatGPT Sites. The exported source requires a new Sites project ID (replace the placeholder in `.openai/hosting.json`), a D1 binding named `DB`, the SQL migration in `drizzle/`, and the platform's trusted sign-in integration. Configure `HUNTBOARD_DEFAULTS` in the hosting environment, not in source control; include owner email, name, role, salary, target, notice, locations and other profile fields. Only a trusted platform authentication layer should set the authenticated-user headers. Do not expose the worker directly to untrusted clients without authenticating those headers.

No real profile, job applications, credentials, database export or private deployment identifier is included.

## Notes

This repository is a sanitized portfolio export of the working personal tracker, made with AI-assisted development. The live personal tracker is owner-only.
