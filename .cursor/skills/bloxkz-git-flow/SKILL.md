---
name: bloxkz-git-flow
description: >-
  Git branching for Bloxkz on GitHub. Use topic branches off develop, merge back
  into develop, release develop to main, and push all branches. Use when the user
  asks to commit, branch, merge, push, or release work in Bloxkz-main.
---

# Bloxkz git flow

## Repo guard

- Repository root must be `Bloxkz-main`, not the user home directory.
- Before any git command: `git rev-parse --show-toplevel` must end with `Bloxkz-main`.
- If top-level is `C:/Users/Omen` (or anything else), stop and `cd` into Bloxkz-main or use `git -C <path-to-Bloxkz-main>`.
- Remote: `origin` → `https://github.com/Bleyle823/Bloxkz.git`.

## Branch model

| Branch | Role |
|--------|------|
| `main` | Production / demo-stable; only receives merges from `develop` |
| `develop` | Integration; all feature work lands here first |
| `feat/<scope>` | One logical slice of work (short-lived) |

Never force-push `main` or `develop`.

## Start new work

1. `git checkout develop`
2. `git pull origin develop`
3. `git checkout -b feat/<scope>`

Use scopes such as `scaffold`, `arc-money`, `x402`, `morse`, `workflow`, `agent-ui`, or a new name that matches the change.

## Commit quality (commit-work)

Follow the **commit-work** skill in `commit-work/SKILL.md` on this machine:

1. `git status` and `git diff` (and `git diff --stat` if large).
2. Split unrelated changes into separate commits (logic vs docs, feat vs chore).
3. Stage **named paths only** — never `git add .` or `git add -A`. Use `git add -p` when one file mixes concerns.
4. `git diff --cached` — confirm no `.env`, `.env.local`, `node_modules`, `.next`, or `data/`.
5. Conventional Commits: `type(scope): summary` plus a short body (what / why).
6. Run `npm run typecheck` (or `npm run build` when routing changes) before pushing.

## Keep topic branches current

Before merging a topic branch into `develop`:

1. `git checkout feat/<scope>`
2. `git merge develop` (resolve conflicts on the feature branch)
3. `npm run typecheck`
4. `git push origin feat/<scope>`

After another topic merged into `develop`, merge `develop` into any still-open `feat/*` branches the same way.

Do not rebase commits that are already on `origin`.

## Land on develop

1. `git checkout develop`
2. `git pull origin develop`
3. `git merge feat/<scope>` (use a merge commit, not squash)
4. `git push origin develop`

## Release to main

When `develop` is ready for a demo or tag:

1. `git checkout main`
2. `git pull origin main`
3. `git merge develop` (merge commit, not squash)
4. `git push origin main`
5. `git checkout develop && git merge main && git push origin develop` if `main` gained merge metadata only

## Push discipline

- First push of a branch: `git push -u origin HEAD`
- After that: `git push origin <branch>`
- Push every updated topic branch so GitHub stays in sync with local work.
- Delete remote topic branches only when the user asks.

## Checklist (copy when shipping)

```
- [ ] Repo top-level is Bloxkz-main
- [ ] On feat/<scope>, merged latest develop
- [ ] Commits are Conventional, no secrets in diff
- [ ] typecheck passed
- [ ] Merged feat/<scope> → develop, pushed develop
- [ ] Merged develop → main when releasing, pushed main
- [ ] Pushed feat/<scope> and any other touched branches
```