# License decision — prepared, not taken

Status: **open — the project owner decides.** Current state: `"license": "UNLICENSED"` in `package.json`, packaging with `--skip-license`. Nothing in this repository grants anyone rights to use, copy or modify it until a license is chosen.

This page lays out the options. It is not legal advice; for a commercial plan or contributions from others, a lawyer should confirm the choice.

## What has to be licensed

| Part | Notes |
|---|---|
| Extension code (`src/`, `runtime/`, `scripts/`) | Software license |
| Learning content (`content/packs/`: lessons, missions, solutions) | Often licensed separately (content licenses like CC BY / CC BY-SA fit text better than software licenses) |
| Design assets (`media/`, icon, theme tokens) | Can follow the code license or be reserved |
| Bundled third-party code | Already licensed by its authors — see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) (MIT, Apache-2.0, OFL fonts); any choice must stay compatible and keep the notices |

## Options

| Option | Effect | Fits when |
|---|---|---|
| **MIT** (code) | Anyone may use, modify, sell; only the notice must be kept. Simple, compatible with all bundled components | Maximum adoption, contributions welcome, no commercial exclusivity needed |
| **Apache-2.0** (code) | Like MIT plus an explicit patent grant and change notices | Same as MIT, with more legal clarity for companies |
| **MPL-2.0** (code) | Changes to existing files must stay open; can be combined with closed code | Keep improvements to the extension open without forcing it on everything around it |
| **GPL-3.0** (code) | Distributed derivatives must be GPL as well | A fork must stay open source |
| **Proprietary / source-available** | All rights reserved, or a custom license (e.g. free use, no redistribution) | Commercial plans; contributions need a contributor agreement |
| **CC BY 4.0 / CC BY-SA 4.0** (content only) | Content may be reused with attribution (SA: under the same terms) | Combined with a code license above, so lessons can be translated and shared |

Common combinations: *MIT (code) + CC BY 4.0 (content)* for an open project; *proprietary* for a commercial product.

## Consequences of the choice

- **Marketplace:** publishing works with any license; `vsce` warns without a LICENSE file (that is why `--skip-license` is set today).
- **Contributions:** with an open license, the "inbound = outbound" convention usually suffices; with a proprietary one, a CLA is needed.
- **Exported learner projects** belong to the learner — the generated README already says "This is your code. Choose a license before you publish it." The generated tests are derived from mission content; if content stays proprietary, consider stating that exported tests may be used freely by the learner.

## To do after the decision

1. `LICENSE` (and possibly `LICENSE-content`) file in the repository root.
2. `package.json` → `"license": "<SPDX id>"`; remove `--skip-license` from the `package` script.
3. README "License" section, CONTRIBUTING (contributions accepted?), THIRD_PARTY_NOTICES unchanged.
4. Release checklist §5 continues.
