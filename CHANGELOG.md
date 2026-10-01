# Changelog

All notable changes are recorded here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [Unreleased]

### Added
- Repository scaffold, BRD and build prompt in `docs/`, contribution rules, ADR process.
- Shared Ludo rules spec with Java and TypeScript engines, deterministic HMAC RNG, conformance fixtures and traces.
- Guest sign-in with rotating refresh tokens; online private rooms by 6-digit code over WebSocket; offline Ludo vs computer.
- Festive UI: Poppins font, toran header, 3D buttons, animated board, dice and tokens, haptics.
- Result screen with medals and win confetti; online lobby with code tiles and share sheet.

### Security
- Rate limits on sign-in, refresh, WebSocket messages and wrong room codes (per player and per network address).
- Strict match-config parsing (no type coercion) at the protocol boundary.
