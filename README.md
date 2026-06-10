# discord-typed

A modern, type-safe Discord framework built directly on the **official Discord API** — no `discord.js` runtime dependency.

Inspired by the architecture of Nuxt and Next.js, powered by the [unjs](https://unjs.io) toolchain.

## Status

Early skeleton. Public API is unstable.

## Packages

| Package              | Description                                                |
| -------------------- | ---------------------------------------------------------- |
| `discord-typed`      | Framework core (REST + Gateway + types)                    |
| `@discord-typed/cli` | CLI for scaffolding, dev, and build                        |
| `@discord-typed/kit` | Module/plugin authoring helpers, `c12`-based config loader |

## Quick start

```bash
bun install
bun run stub      # link package entries for dev
bun run --filter playground dev
```

## Stack

- **Runtime types**: `discord-api-types` (official-derived, types-only)
- **REST**: `ofetch`
- **Gateway**: `ws` + custom client
- **Config**: `c12` (loads `discord.config.ts`)
- **CLI**: `citty`
- **Logger**: `consola`
- **Hooks**: `hookable`
- **Env**: `@dotenvx/dotenvx`
- **Build**: `unbuild`
- **Lint/Format**: ESLint (flat, TS) + Prettier (TS config)
- **Test**: Vitest

## License / 授權條款 / 授权条款

> ⚠️ **Legal binding is the English text.** The Chinese translations below are informational only.<br>
> ⚠️ **法律效力以英文版本為準**,下方中文翻譯僅供理解。<br>
> ⚠️ **法律效力以英文版本为准**,下方中文翻译仅供理解。

### English

Copyright (C) 2026 naruko_hstk<br>
Copyright (C) 2026 Anthropic, PBC

discord-typed is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License** as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

discord-typed is distributed in the hope that it will be useful, but **WITHOUT ANY WARRANTY**; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with this program. If not, see <https://www.gnu.org/licenses/>.

Full text: [LICENSE](./LICENSE) · SPDX: `GPL-3.0-or-later` · Authorship: [AUTHORS.md](./AUTHORS.md)

### 繁體中文

著作權所有 (C) 2026 naruko_hstk<br>
著作權所有 (C) 2026 Anthropic, PBC

discord-typed 是自由軟體:您可以依據自由軟體基金會所發布的 **GNU 通用公共授權條款**第三版,或(依您選擇)任何後續版本,再散布並修改本軟體。

本軟體之散布乃希望其能有用,但**不附帶任何擔保**,甚至連適售性或特定用途適用性的默示擔保亦不提供。詳情請見 GNU 通用公共授權條款。

您應該已連同本軟體收到一份 GNU 通用公共授權條款副本。若未收到,請見 <https://www.gnu.org/licenses/>。

完整條款:[LICENSE](./LICENSE) · SPDX:`GPL-3.0-or-later` · 著作權人列表:[AUTHORS.md](./AUTHORS.md)

### 简体中文

版权所有 (C) 2026 naruko_hstk<br>
版权所有 (C) 2026 Anthropic, PBC

discord-typed 是自由软件:您可以依据自由软件基金会发布的 **GNU 通用公共许可证**第三版,或(依您选择)任何后续版本,再分发并修改本软件。

本软件的分发是希望其能有用,但**不附带任何担保**,甚至不包括适销性或特定用途适用性的默示担保。详情请见 GNU 通用公共许可证。

您应该已随本软件收到一份 GNU 通用公共许可证副本。若未收到,请见 <https://www.gnu.org/licenses/>。

完整条款:[LICENSE](./LICENSE) · SPDX:`GPL-3.0-or-later` · 版权人列表:[AUTHORS.md](./AUTHORS.md)
