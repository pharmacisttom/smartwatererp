---
trigger: always_on
description: Git branching strategy, Conventional Commits, and repository hygiene.
---

# Git Workflow Rules

- **Branches:** `main` (approved releases), `develop` (integration), `feature/*` (development), `fix/*`, `release/*`, `hotfix/*`.
- **Current Work:** Develop on `feature/phase-00-foundation` branched from `develop`. Never force-push or auto-merge into `main`.
- **Commit Format:** Use Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`).
- **Pre-Commit Hygiene:** Check `git status` and verify no `.env`, `*.sql` dumps (except `infrastructure/docker/mysql/init/*.sql`), or PII are staged.
