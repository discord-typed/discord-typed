# discord-typed Roadmap

## Done

|      Wave | Title                                                                                                 |
| --------: | ----------------------------------------------------------------------------------------------------- |
|         1 | Monorepo + tooling (TS 6, ESLint+Prettier via plugin, husky+lint-staged, commitlint, CI/CD, git-flow) |
|         2 | Framework core — Client / REST / Gateway / Hookable / c12 / `startApp()`                              |
| 2 (cont.) | Commands & events loaders, dispatcher, slash sync, built-in `/help`, all `define*`                    |
|       2.5 | Framework logger — `useLogger` + AsyncLocalStorage userId tagging + redact                            |
|         3 | CLI — `discord-typed dev` / `build` / `deploy` / `add` / `init`                                       |
|       3.5 | Slash-sync payload hash cache (skip unchanged deploys, prevent 429)                                   |
|         4 | Subcommands — folder convention + `defineSubcommand` + `InferOptions` type inference                  |
|         5 | Presence / Activity API                                                                               |

## Near-term

| Wave | Title                           | Notes                                                                                                                                                          |
| ---: | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|    6 | **Components & Modals**         | Buttons, select menus, text inputs, modals — `defineComponent` / `defineModal`, glob+regex `custom_id` routing, static+inline patterns, `awaitButton()` helper |
|    7 | Middleware (wire to dispatcher) | cooldown / permission check / guildOnly built-ins                                                                                                              |
|    8 | Cron / Scheduler                | Wire `defineCron`, node-cron-compatible expressions, timezone support                                                                                          |
|    9 | **Message helpers**             | `client.channels.send()`, `EmbedBuilder`, edit / delete / react, attachment upload (multipart)                                                                 |
|   10 | **Threads / Forum / News**      | `client.threads.create()`, forum posts, `message.publish()` (crosspost), follow channel                                                                        |

## Mid-term

| Wave | Title                               | Notes                                                                   |
| ---: | ----------------------------------- | ----------------------------------------------------------------------- |
|   11 | Storage (`useStorage`)              | unstorage adapter, per-guild prefix override                            |
|   12 | Module / Plugin system              | `defineModule` becomes real, modules can register commands/events/hooks |
|   13 | Templates content (#17)             | `templates/default` + `templates/pglite`, CI sync to standalone repo    |
|   14 | `discord-typed build` WASM handling | Compile-time wasm bundling for PGlite et al.                            |
|   15 | Auto-generated `.d.ts`              | Nuxt-style type artefact for IDE completion                             |
|   16 | Subcommand groups + autocomplete    | Discord SUB_COMMAND_GROUP, `ApplicationCommandAutocomplete`             |
|   17 | Auto-imports (unimport)             | `utils/{shared,bot,api,web}` scoped auto-import                         |
|   18 | Logger advanced (2.5c)              | File reporter, Discord webhook reporter, JSON output, Sentry adapter    |
|   19 | Voice                               | Voice gateway, opus, `client.joinVoice()`, music bot demo               |

## Long-term

| Wave | Title                                                           |
| ---: | --------------------------------------------------------------- |
|   20 | API layer (`api.ts`) — h3 server + OAuth2 verify bot author     |
|   21 | Web UI (`web.ts`) — Nitro 3 + Vite + Vue, `pages/` + `layouts/` |
|   22 | Sharding                                                        |
|   23 | Test coverage (vitest, mock REST, integration tests)            |
|   24 | Docs site (VitePress / Nuxt Content)                            |

## Outstanding tech debt

- [ ] `client` typed as `unknown` in some contexts (generic / circular concern)
- [ ] `consola.withTag(...)` still used inside client.ts/gateway.ts (does not pass redaction)
- [ ] Vitest config dropped (zero test coverage)
- [ ] Message command tokenizer does not honor quotes (`!echo "with spaces"` splits)
- [ ] Reply does not support deferred responses (`type: 5`), long-running commands will fail
- [ ] No automatic shard count negotiation
