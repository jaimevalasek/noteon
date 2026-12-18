---
project_name: "NoteOn"
project_type: "web_app"
profile: "developer"
framework: "Node"
framework_installed: true
classification: "MICRO"
interaction_language: "pt-BR"
conversation_language: "pt-BR"
design_skill: "interface-design"
test_runner: "vitest"
auto_handoff: true
web3_enabled: false
web3_networks: ""
contract_framework: ""
wallet_provider: ""
indexer: ""
rpc_provider: ""
aioson_version: "1.95.2"
generated_at: "2026-08-15T06:39:02.351Z"
---

# Project Context

## Stack
- Backend: Node + Express 5 + better-sqlite3
- Frontend: React 19 + Vite 7 + zustand
- Database: SQLite local em data/, migrações aditivas por PRAGMA user_version
- Auth: nenhum (app local do AIOSON Play, sem aioson-auth)
- UI/UX: design system próprio em src/ui (tokens, Modal, Toast, motion)

## Services
- Queues: 
- Storage: 
- WebSockets: 
- Email: 
- Payments: 
- Cache: 
- Search: 

## Web3
- Enabled: no
- Networks: [not applicable]
- Contract framework: [not applicable]
- Wallet provider: [not applicable]
- Indexer: [not applicable]
- RPC provider: [not applicable]

## Installation commands
- `pnpm install`
- `pnpm dev` (backend + frontend)
- `pnpm test` (vitest) · `pnpm test:e2e` (playwright)

## Notes
- [none]

## Conventions
- Language: pt-BR
- Code comments language: pt-BR
- DB naming: snake_case
- JS/TS naming: camelCase
