# Security Policy — PomoDora

**Developer:** NRMT

## Reporting a Vulnerability

If you discover a security issue in **PomoDora**, please do **not** post exploit details publicly.

Report it privately via **GitHub Security Advisories** (**Security → Advisories → Report a vulnerability**) on this repository or contact **NRMT** directly.

## Self-Hosting Notes

- Room codes are lightweight collaboration identifiers intended for trusted devices/friends on LAN or private deployments — not high-security authentication tokens.
- If exposing `server/index.mjs` on the internet, deploy behind HTTPS/WSS (handled automatically by Render, Fly.io, Railway, Cloudflare Tunnel, or a reverse proxy such as Caddy or Nginx).
