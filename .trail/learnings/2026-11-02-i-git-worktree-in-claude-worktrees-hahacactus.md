---
title: I git worktree in .claude/worktrees/ non hanno node_modules
author: Hahacactus
date: 2026-11-02
id: l-40758446
scope: repo
status: active
touches:
  - package.json
---

## Decided
I git worktree creati in `.claude/worktrees/<nome>/` NON contengono `node_modules` (è gitignored, vive solo nel checkout principale `/Users/lollo/Desktop/Budget_Famiglia`). Per girare `node_modules/.bin/tsc --noEmit -p .` o `npm run build` dal worktree, symlinka prima:
```
ln -s /Users/lollo/Desktop/Budget_Famiglia/node_modules ./node_modules
```
`package.json` è identico (stesso commit base) quindi le dipendenze combaciano. Il symlink è gitignored, innocuo. Vedi anche vercel-deploy-manual-recipe.

_From Claude Code's memory of this repo, last updated Sep 17._
