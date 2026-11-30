# Homework Hustle — notes for Claude

Static family homework/chores/lessons app served by GitHub Pages at https://jaytori.github.io/homework-hustle/ (no build step).
Files: index.html, style.css, app.js (all logic), manifest.json, icon.png, version.json.

## Releasing a change (every push)
Bump the version string (format YYYY.MM.DD-N) in ALL THREE places, so open apps show the "New version ready" banner:
1. `APP_VERSION` at the top of app.js
2. `version.json`
3. the `?v=` query strings on style.css and app.js in index.html

Then `node --check app.js`, commit, and push to `main`. Pages redeploys in ~1 minute.

## Don't break
- Google Calendar sync stores tasks as events with `extendedProperties.shared` keys prefixed `jq…` and a hidden meta event (`jqMeta=1`, dated 2020-01-01). Keep these keys stable.
- localStorage keys are prefixed `jq.`.
