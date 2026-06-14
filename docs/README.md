# discord-typed docs

MDC-formatted documentation. Ready to drop into a Nuxt 5 + Nuxt UI Pro + Nuxt Content site.

## Layout

```
docs/
└── content/
    ├── index.md                          (landing)
    ├── 1.getting-started/
    │   ├── 1.installation.md
    │   ├── 2.first-bot.md
    │   └── 3.directory-structure.md
    ├── 2.concepts/
    │   ├── 1.bot.md
    │   ├── 2.commands.md
    │   ├── 3.subcommands.md
    │   ├── 4.components.md
    │   ├── 5.modals.md
    │   ├── 6.events.md
    │   ├── 7.middleware.md
    │   ├── 8.cron.md
    │   └── 9.presence.md
    ├── 3.api/
    │   ├── 1.client.md
    │   ├── 2.embed.md
    │   ├── 3.channels.md
    │   ├── 4.messages.md
    │   ├── 5.threads.md
    │   ├── 6.logger.md
    │   └── 7.config.md
    ├── 4.cli/
    │   ├── 1.dev.md
    │   ├── 2.deploy.md
    │   ├── 3.build.md
    │   ├── 4.add.md
    │   └── 5.init.md
    └── 5.recipes/
        ├── 1.cooldown-per-command.md
        ├── 2.voting-poll.md
        ├── 3.daily-presence-rotation.md
        ├── 4.announcement-publish.md
        └── 5.forum-bot.md
```

## MDC components used

- `::u-page-hero` / `::u-page-section` / `::u-page-feature` / `::u-page-card` (Nuxt UI Pro landing components)
- `::u-button` / `::u-button-group`
- `::card-group` / `::field-group` / `::field` (Nuxt UI Pro docs blocks)
- `::tabs` / `::div{label="..."}`
- `::callout` / `::code-group` / `::file-tree`
- `::u-icon{name="i-lucide-..."}` inline icons
- Standard `prose-pre` / fenced code blocks

These are all standard Nuxt UI Pro Docs blocks — should drop in without changes once the Nuxt 5 site is set up.

## Hosting (planned)

- Nuxt 5 (waiting for PTR)
- Nuxt Content (latest)
- Nuxt UI Pro Docs
- Routes preserve the numbered prefix → URLs without prefix (Nuxt Content default behaviour)

## Status

| Section                   | Status                                  |
| ------------------------- | --------------------------------------- |
| Landing                   | ✅ done                                 |
| Getting started (3 pages) | ✅ done                                 |
| Concepts (9 pages)        | ✅ done                                 |
| API (7 pages)             | ✅ done                                 |
| CLI (5 pages)             | ✅ done                                 |
| Recipes (5 pages)         | ✅ done                                 |
| Modules (Wave 12)         | — pending impl                          |
| Storage (Wave 11)         | — pending impl                          |
| Threads concept page      | — covered in API section, may split out |

Total: **29 pages** of structured docs ready to render.
