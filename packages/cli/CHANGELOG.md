# @discord-typed/cli

## 1.0.1

### Patch Changes

- [`035955a`](https://github.com/discord-typed/discord-typed/commit/035955aef25c478fd7e6c201730aa74c47ff50b5) Thanks [@naruko-hstk](https://github.com/naruko-hstk)! - # Initial public release

  First real release of the discord-typed framework — a modern, type-safe Discord bot framework built directly on the official Discord API, powered by the unjs ecosystem.

  ## Highlights
  - **Core runtime** — Client, REST, Gateway, hookable lifecycle, c12-based config (`discord.config.ts`)
  - **File-based loaders** — `commands/`, `events/`, `components/`, `modals/`, `middlewares/`, `crons/` (Nuxt-style convention)
  - **Subcommands** — folder convention (`commands/<parent>/<sub>.ts`) up to depth 3
  - **Type-safe options** — `defineCommand` with `as const` option arrays inferring handler argument types
  - **Components & modals** — group + type composition (no manual `custom_id` strings)
  - **Middleware** — composable, with built-in cooldown / permission / guildOnly
  - **Cron** — `defineCron` powered by `croner` with timezone support
  - **Presence** — `definePresence` + rotation hooks
  - **Message helpers** — `EmbedBuilder`, channels/messages/attachments, threads/forum/news
  - **Logger** — `useLogger` with AsyncLocalStorage userId tagging and token redaction
  - **CLI** — `discord-typed dev` / `build` / `deploy` / `add` / `init`
    - `dev` watches for changes, hot-reloads loaders, and skips unchanged slash-command deploys via SHA-256 payload cache (no more 429)
    - `build` compiles to a single portable binary via `bun build --compile` + static manifest generation
  - **Built-in `/help`** auto-generated from loaded commands
  - **GPL-3.0-or-later** licensed

- Updated dependencies [[`035955a`](https://github.com/discord-typed/discord-typed/commit/035955aef25c478fd7e6c201730aa74c47ff50b5)]:
  - discord-typed@1.0.1
  - @discord-typed/kit@1.0.1
