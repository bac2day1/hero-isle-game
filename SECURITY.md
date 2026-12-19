# Security

## Report privately

[Report a vulnerability to the maintainers](https://github.com/bac2day1/hero-isle-game/security/advisories/new). Please **do not** post security details in a public issue, pull request or game chat.

- Include the commit or version, browser, Node.js version, play mode, impact and a minimal way to reproduce the problem on your own test server.
- Remove personal data, cookies, credentials, room invites and private network addresses. Never attach `.env` or the account database.
- Keep the report private while the maintainers investigate and coordinate a fix. Security fixes target the current `main` branch.

## Host safely

- `npm start` defaults to loopback. The LAN launchers listen on all interfaces by default. Only use them on a trusted network; don't forward the game port to the Internet.
- For remote hosting, use HTTPS and secure WebSockets behind a trusted reverse proxy. Restrict direct access to the Node server. The Internet game setting changes the simulation rate, not network security.
- Keep `.env` private and `HERO_ISLE_DATA_DIR` outside served directories. Back up player data separately. Rotate any exposed credentials at their provider.
- The server can pull and run changes from its Git remote while idle. Use a trusted checkout and an unprivileged account. Set `AUTO_UPDATE=0` to review updates before deploying.
