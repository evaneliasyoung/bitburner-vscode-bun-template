# Bitburner scripts

This is a Bun-powered TypeScript template for writing [Bitburner](https://bitburner.com/) scripts in a local editor and synchronizing them to the game through Bitburner's Remote API.

The sync server watches `src/`, pushes changed files to the `home` server, removes files deleted locally, and refreshes the Bitburner type definitions on connection.

## Prerequisites

- [Bun](https://bun.com/) (the project was created with Bun 1.4)
- Bitburner (web or Electron/Steam)

## Getting started

Install dependencies from the repository root:

```bash
bun install
```

Start the sync server:

```bash
bun run dev
```

The server listens on `ws://127.0.0.1:12525` by default.
In Bitburner, open **Options → Remote API**, enter port `12525`, disable **Use WSS** for this local non-TLS server, and press **Connect**.
The terminal running Bun should report the connection and the initial file synchronization.

After connecting, files in `src/` are available on the configured target server.
For example, the starter script can be run from the Bitburner terminal with:

```text
run main.ts
```

Keep the sync server running while editing.
Changes are debounced briefly and sent automatically.

## Project layout

| Path                    | Purpose                                                             |
| ----------------------- | ------------------------------------------------------------------- |
| `src/`                  | TypeScript/JavaScript files synchronized to Bitburner               |
| `src/main.ts`           | Starter Netscript entry point                                       |
| `tooling/sync.ts`       | Bun WebSocket server, initial sync, and file watcher                |
| `tooling/config.ts`     | Sync server and file-selection settings                             |
| `tooling/api.ts`        | Bitburner Remote API client                                         |
| `@types/bitburner.d.ts` | Definitions downloaded from the connected game; do not edit by hand |
| `tsconfig.scripts.json` | TypeScript settings for scripts in `src/`                           |
| `tsconfig.tooling.json` | TypeScript settings for the Bun tooling                             |

Write game code under `src/`.
A script entry point should export Bitburner's `main` function and accept an `NS` argument, for example:

```ts
import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  ns.tprint("Hello from TypeScript");
}
```

The `@ns` import is provided by the generated Bitburner definitions.
Those definitions are refreshed each time the game connects to the sync server.

For imports between scripts, use paths rooted at `src/` and omit the file extension.
For example, `src/lib/helpers.ts` can be imported as `import { helper } from "lib/helpers"`.

## Configuration

Edit [`tooling/config.ts`](tooling/config.ts) to change the defaults:

| Setting           | Default                              | Description                                   |
| ----------------- | ------------------------------------ | --------------------------------------------- |
| `host`            | `127.0.0.1`                          | Address where the WebSocket server listens    |
| `port`            | `12525`                              | Remote API port                               |
| `sourceDirectory` | `src`                                | Local directory to watch and synchronize      |
| `definitionFile`  | `@types/bitburner.d.ts`              | Destination for generated game definitions    |
| `targetServer`    | `home`                               | Bitburner server receiving synchronized files |
| `extensions`      | `.js`, `.jsx`, `.ts`, `.tsx`, `.txt` | File types included in synchronization        |

Paths are resolved relative to the directory from which the sync command is started.
Run commands from the repository root unless you have intentionally changed the paths.

## Commands

```bash
bun run dev            # Start the sync server (watch mode)
bun run sync           # Start the sync server
bun run typecheck      # Type-check scripts and tooling
bun run lint           # Run ESLint
bun run lint:fix       # Apply ESLint fixes
bun run format         # Format the repository with Prettier
bun run format:check   # Check formatting without changing files
bun run check          # Run typecheck, lint, and formatting checks
```

There is no separate build step: the sync server sends the selected source files directly to Bitburner through the Remote File API.

## Troubleshooting

### Bitburner does not connect

Make sure `bun run dev` is still running, the port in Bitburner matches the port printed by the server, and **Use WSS** is disabled when connecting to the default local `ws://` endpoint.
If another process owns port `12525`, change `port` in `tooling/config.ts` and use the new port in Bitburner.

### Files are not synchronized

Only files with extensions listed in `config.extensions` are synchronized.
Confirm the file is below `src/`, save it after the game has connected, and check the sync-server terminal for a `[push]` or `[delete]` message.

### Types are stale or missing

Reconnect Bitburner to refresh `@types/bitburner.d.ts`.
The file is generated by the Remote API and should not be edited manually.

### A script fails in game

Run `bun run typecheck` locally first.
Also confirm that the file's imports are rooted at the `src/` directory, are extensionless, and that the script has an exported `main(ns)` entry point.
