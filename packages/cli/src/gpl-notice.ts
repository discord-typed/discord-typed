/*
 * discord-typed — modern, type-safe Discord framework
 * Copyright (C) 2026 naruko_hstk
 * Copyright (C) 2026 Anthropic, PBC
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * GPL §0 / §5 / §6 mandated notices, displayed by the CLI itself when
 * launched without a subcommand (the "interactive entry") and by
 * `--warranty` / `--conditions`. Kept in a single file so the exact
 * wording matches the LICENSE file.
 *
 * These strings are intentionally NOT translated. The legally binding
 * GPL text is English; informational notices that mirror it must stay
 * in the same language to avoid ambiguity about which version governs.
 */

export function buildBanner(version: string): string {
  return [
    `discord-typed ${version}`,
    "Copyright (C) 2026 naruko_hstk",
    "Copyright (C) 2026 Anthropic, PBC",
    "",
    "This program comes with ABSOLUTELY NO WARRANTY; for details type `discord-typed --warranty`.",
    "This is free software, and you are welcome to redistribute it",
    "under certain conditions; type `discord-typed --conditions` for details.",
    "",
    "Source: https://github.com/discord-typed/discord-typed",
  ].join("\n")
}

export const GPL_WARRANTY = `DISCLAIMER OF WARRANTY (GPL-3.0-or-later, sections 15–16)

15. Disclaimer of Warranty.

THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY
APPLICABLE LAW. EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT
HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT
WARRANTY OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE. THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE
OF THE PROGRAM IS WITH YOU. SHOULD THE PROGRAM PROVE DEFECTIVE, YOU
ASSUME THE COST OF ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

16. Limitation of Liability.

IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MODIFIES AND/OR
CONVEYS THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES,
INCLUDING ANY GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES
ARISING OUT OF THE USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT
NOT LIMITED TO LOSS OF DATA OR DATA BEING RENDERED INACCURATE OR
LOSSES SUSTAINED BY YOU OR THIRD PARTIES OR A FAILURE OF THE PROGRAM
TO OPERATE WITH ANY OTHER PROGRAMS), EVEN IF SUCH HOLDER OR OTHER
PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

Full license text: see the LICENSE file shipped with this program, or
visit <https://www.gnu.org/licenses/gpl-3.0.html>.`

export const GPL_CONDITIONS = `REDISTRIBUTION CONDITIONS (GPL-3.0-or-later, summary)

You are free to redistribute and/or modify discord-typed under the
terms of the GNU General Public License version 3 or, at your option,
any later version. The most important conditions are:

  * You must include a copy of the license with every distribution
    (source or binary). See the LICENSE file.

  * If you modify the source, you must mark your changes and license
    the modified work under the same GPL terms.

  * If you distribute the program in object code form (e.g. a compiled
    binary), you must provide the corresponding source code, either
    bundled with the binary or via a written offer valid for at least
    three years (GPL §6). discord-typed's official binaries print the
    source URL on startup.

  * You cannot impose further restrictions on recipients' exercise of
    the rights granted by the GPL (GPL §10).

  * Linking discord-typed into a larger work creates a combined work
    that must itself be GPL-licensed when distributed (GPL §5).

This is a non-binding summary. The legally binding text is the full
GPL-3.0 in the LICENSE file or at
<https://www.gnu.org/licenses/gpl-3.0.html>.`
