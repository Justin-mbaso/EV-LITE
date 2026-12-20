# Consolidation history and attribution

Gate 11 imports were performed locally after reviewing the two working trees, all reachable commit histories and known local secret matches. No remote was fetched over the network and neither original repository was rewritten.

| Original repository | Original main HEAD | Reachable commits | Original upstream |
|---|---|---:|---|
| Frontend EVLiter | `81412a154460a74ba2fb4bf4778577de62f20187` | 20 | https://github.com/EmekaManuel/EVLiter |
| Backend EvLiter-Server | `a35f4eec7ee02c33bfee83f9c9ccfba23f6294df` | 11 | https://github.com/EmekaManuel/EvLiter-Server |

The new main branch begins with private-artifact exclusions, then one import merge per application. Each import used an unrelated-history `ours` merge followed by a prefixed tree import. The original commits, IDs, authors, dates and messages remain reachable ancestors; only the new import trees place files beneath frontend/ and backend/. This is not a history squash or author rewrite. Historical commits still show their original, unprefixed file paths.

Commit `db2c392251a1191fb1a231ecf4c09ea82f66c65a` then transfers the approved current Sessions 1–3 working source, including legitimate untracked files, into that structure. Shared frontend documentation moves to docs/; backend technical documentation moves to docs/backend/. Subsequent Gate 11 commits contain scoped polish, configuration/path adaptations, documentation and regression evidence summaries. Local legacy tracking refs preserve convenient access to the source heads; they are not configured network remotes.

The original repositories remain independent backups. Dependencies, actual environments, database contents, generated recognition images, traces and QA artifacts are not imported into the publishable tree. Existing generated images stay in the original private directory; future recognition images belong in an ignored runtime directory or a separately secured storage migration. No database or asset-storage migration is implied by this source consolidation.

Original authorship is not a new license grant. The frontend has no standalone project license declaration in the imported source; the backend package declares ISC. Existing asset attribution and provider documentation are retained, but the owner must confirm publication rights for upstream code and automotive/reference artwork before making a new public repository. No replacement license or claim of image ownership was invented.

No GitHub repository, visibility setting or remote is created by the migration. The owner must authorize the destination and publication separately.
