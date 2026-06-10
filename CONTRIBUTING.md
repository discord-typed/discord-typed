# Contributing to discord-typed

## License of contributions / 貢獻授權 / 贡献许可 (inbound = outbound)

> ⚠️ The English text is authoritative. Chinese translations are informational only.<br>
> ⚠️ 英文版本為準,中文翻譯僅供理解。<br>
> ⚠️ 英文版本为准,中文翻译仅供理解。

### English

discord-typed is licensed under **GPL-3.0-or-later**. By submitting a pull request, issue patch, or any other contribution, you agree that your contribution is licensed under the same terms — GPL-3.0-or-later — and that you have the right to license it that way.

This is the default per [GitHub Terms of Service §D.6](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#6-contributions-under-repository-license), but we restate it here for clarity. No separate CLA is required.

### 繁體中文

discord-typed 採用 **GPL-3.0-or-later** 授權。提交 pull request、issue patch 或任何其他貢獻,即表示您同意您的貢獻以相同條款(GPL-3.0-or-later)授權,且您擁有以此方式授權的權利。

依據 [GitHub 服務條款 §D.6](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#6-contributions-under-repository-license),此為預設行為,我們在此重申以求明確。**無需另行簽署 CLA(貢獻者授權協議)。**

### 简体中文

discord-typed 采用 **GPL-3.0-or-later** 许可证。提交 pull request、issue patch 或任何其他贡献,即表示您同意您的贡献以相同条款(GPL-3.0-or-later)授权,且您拥有以此方式授权的权利。

根据 [GitHub 服务条款 §D.6](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#6-contributions-under-repository-license),此为默认行为,我们在此重申以求明确。**无需另行签署 CLA(贡献者许可协议)。**

## Branching model — git-flow

| Branch          | Purpose                                              | PRs from                                              |
| --------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| `master`        | Production. Always releasable. Tagged with `vX.Y.Z`. | `release/*`, `hotfix/*`                               |
| `develop`       | Integration. Next-release work lands here.           | `feature/*`, `bugfix/*`                               |
| `feature/<id>`  | New work (single feature / refactor).                | from `develop`                                        |
| `bugfix/<id>`   | Non-urgent fix targeting next release.               | from `develop`                                        |
| `release/<ver>` | Stabilization branch when cutting a release.         | from `develop`, merges to both `master` and `develop` |
| `hotfix/<ver>`  | Urgent production fix.                               | from `master`, merges to both `master` and `develop`  |

CI runs on push to `master`, `develop`, `release/**`, `hotfix/**`, and PRs into `master`, `develop`, `release/**`. Dependabot opens PRs against `develop`.

## Atomic commit principle

Every commit MUST:

1. **Be a single logical change.** One concern per commit. Don't mix refactor + feature + format. If you want to split, do it before pushing (`git rebase -i`).
2. **Build, lint, typecheck, and test green on its own.** A reviewer who checks out any single commit should find a working tree. No "WIP", no half-applied diffs.
3. **Have a clear subject line in imperative mood** following [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` new feature
- `fix:` bug fix
- `docs:` docs only
- `refactor:` code change that neither fixes a bug nor adds a feature
- `perf:` performance
- `test:` tests
- `build:` build system / deps
- `ci:` CI config
- `chore:` housekeeping
- Scope is encouraged: `feat(gateway): handle resume opcode`.

4. **Explain _why_ in the body**, not what (the diff already says what).

A commit that fails any of these is not atomic — split or rewrite it.

## Workflow

```bash
# Start work
git checkout develop && git pull
git checkout -b feature/short-name

# Develop in atomic commits
bun run lint        # eslint + prettier (single command)
bun run typecheck
bun run test

# Open PR -> develop
```

## Release (changesets)

We use [changesets](https://github.com/changesets/changesets) for versioning and publishing. All three packages are **version-locked** — they always release together at the same version number.

1. **During development**: after making a change worth releasing, run `bun changeset`. Pick the bump type (patch/minor/major) and write a one-line summary. Commit the generated `.changeset/*.md` alongside your code.
2. **On merge to `develop`**: the `Version Packages` workflow opens (or updates) a PR that bumps versions and appends to `CHANGELOG.md`.
3. **Cutting a release**: merge that PR. The release workflow publishes all packages to npm via GitHub Actions Trusted Publisher (OIDC, with provenance attestation) and creates a GitHub Release with the changelog.

You do not need to touch `package.json` versions manually.

## Hotfix

1. `git checkout -b hotfix/X.Y.Z+1 master`
2. Fix + `bun changeset` (patch bump).
3. Merge into `master` (the release workflow handles the rest) and back-merge into `develop`.
