# Upstream 4.2.2 source qualification

## Meaning

This record preserves the replay of the accepted `wolf/v4.1.10` series onto upstream Kener 4.2.2, the upstream seams each patch absorbed, the one new fork patch the release needed, and the source qualification of the public cut. Image builds, deployment, checkpoints and operating readback belong to Wolf Ops' release record, not here. The private plane's own commits and the public plane's hourly-report commit are qualified on their own cuts by that release.

## Exact source

The upstream cut is [`v4.2.2`](https://github.com/rajnandan1/kener/releases/tag/v4.2.2), annotated tag object `19c9f145cc2032f92743c666cba06ff34b05a021`, peeling to `d052dbdd0a5d4fb3d3b33f8a05a940465652fe52`. It contains 4.1.11, 4.2.0, 4.2.1 and 4.2.2: secret masking in reads (GHSA-q2qv-p86w-m24c), spec-checked v4 write bodies, dependency advisories, custom evals in a QuickJS sandbox run in their own process, a per-group Member Display, recurring-maintenance local time across clock changes (one additive migration) and events that affect only hidden monitors kept off the public site.

All 38 accepted commits replay in order with their authorship and messages. The series ends at `3ee894ceb480be499532c39dd62285547e71bee0`; this release adds the readable-API patch `f7136d7ebfbf49f0b3f1e7ae9ebc7932fa6f5268` and this documentation.

## Seams absorbed

| Upstream change                               | Fork resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Per-group Member Display (4.2.1)              | Every group still expands inline. The component accepts upstream's `display` and keeps its compact-grid member rows; the fork's disclosure, group-name accessible name and nested member groups are unchanged. The setting has no effect in the fork.                                                                                                                                                                                                                                                                  |
| Events affecting only hidden monitors (4.2.2) | Upstream's repository filter stays. The admitted-origin guard runs first on incident and maintenance pages, then upstream's 404. Page-scoped lists still include members of shown groups. The visibility and RSS docs state both rules. Upstream's new route tests now pass `locals` and `url`, which the admitted-origin loads read.                                                                                                                                                                                  |
| QuickJS eval sandbox (4.2.0, 4.2.1)           | Kept. The sandbox now also passes JSON `modules` beside `cheerio`, so explicit API observations still receive `modules.request`, and a call may admit extra statuses, so an explicit evaluator may return `NO_DATA`. Legacy evaluators receive the same `modules.request` they did before. Observed-maintenance opt-in composes unchanged.                                                                                                                                                                             |
| Spec-checked v4 write bodies (4.1.11)         | Kept. The page PATCH keeps the fork's preserving reconciliation and its tag-array validation; unknown fields remain accepted. Upstream's request schemas list `default_status` as `UP`, `DOWN`, `DEGRADED`, `MAINTENANCE`, while the fork's explicit observations and Unknown standing rows depend on `NO_DATA`; the first 4.2.2 deployment refused every create and full-definition PATCH that carried it. Both request schemas now admit `NO_DATA`, and route tests cover create, PATCH and refusal of other values. |
| Secret masking in reads (4.1.11)              | Dashboard and trigger masking kept. `/api/v4/monitors` reads stay readable (`f7136d7e`), because every key that reaches them has full access here and Wolf Ops reads heartbeat secrets and Access identities through them. A `PATCH` that sends `********` still keeps the stored value.                                                                                                                                                                                                                               |
| Dependency advisories (4.1.11, 4.2.0)         | The fork's production-dependency patch takes the higher of each pair, and the lockfile is regenerated from the merged manifest.                                                                                                                                                                                                                                                                                                                                                                                        |
| API-key documentation                         | The monitor-history scope and upstream's full-access warning are one list.                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Qualification

| Boundary                                | Actual result                                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public cut `f7136d7ebfbf`, Node 24.17.0 | `npm ci`, brand pin check and all `wolf/brand/pull.test.mjs` cases pass. `npm run check`: zero errors and warnings. `npm test`: 78 files / 1,088 tests pass, Chromium component tests included.                                                                           |
| PostgreSQL 16                           | Native migrate (including upstream's maintenance-timezone migration) and seed pass. Current-status, dashboard, group, explicit-observation, hidden-monitor and member-display readers pass 115 cases. API/dashboard write parity passes 73 cases serially.                |
| MariaDB 11.4.13                         | The same migrate, seed, 115 reader cases and 73 write-parity cases pass.                                                                                                                                                                                                  |
| Write parity under load                 | The first runs on a busy host hit the 5-second default test timeout in the spec walk, and the interrupted case's seed then collided in the next case; the failing subset differed between engines. With `--testTimeout=60000` both engines pass all 73. No source change. |

The private and public-lens cuts carry their own full-suite runs in the Wolf Ops release record.

## Replay account

| Accepted 4.1.10 commit                     | Replayed 4.2.2 commit                      |
| ------------------------------------------ | ------------------------------------------ |
| `a02d7be8477faa16817eee832f96dfd3e448d98e` | `1c107aba5822ca4a18a16fda91367d1dc83bb886` |
| `8b72c999242f4cb15110ed36030294ff60acefb8` | `0901093b8f8185c9008529aa1901cb975b2bc8a6` |
| `aea79074aa53c4fea60edf494d80113ce500fab0` | `6ce5ebc93a9ef02569f88e9594b241c9f99da582` |
| `bae6076ec95b2102567df8fd5c9444e724562721` | `7ff767ed2947f25569ccdd9a10174e00786a3443` |
| `46377a5fa3a50b43f31d934318084fb2617d1108` | `ebba885735ed7efe6533b14aeb771de6f9d80b63` |
| `221a22bde41c9c1f5fedc78dc62cfa402a9e2111` | `1b5928af8276d578f0ccbd50e7c91021e60c83fa` |
| `e3a3ae36e891eb58852e68c1eaddb5261521e1ef` | `76168008bf0801d3ce91723483e4d42300a3dd92` |
| `ffb7190796eac42c995ab166b139a3202b9bfb12` | `0791395a2d7a34fa822d0e886282d9ee61164329` |
| `3f49adfd9dc4e48d156b3c7bed127c8f81ec004f` | `20707ed2b89f7170faf3cd533459e7d24e5d9d0e` |
| `5b526a75e67af532e8852df07e0de47c8ed70e05` | `77bd0badfe804d7671beb6572771637ce096aaef` |
| `5a33565641691757cf0dac9bfd0577420575b822` | `a04b19baea779e3480857f7a38f0628a7e0d12d7` |
| `9a70eb88b288d6dd09861df0db4ffa4f1c323074` | `86007a536af028b36b09f99f330ce7c7ec55b997` |
| `e67614acbf37e5e677d6df2465b4e05e57e28218` | `052bbc8bd8d431fcd9ae59af510a77a4ab1cf725` |
| `b1f93dba262f9e6be3d10e97b7f05bcaeb44f1da` | `7f15dcbcf9837aad2af04c5b25c124ad5976fd59` |
| `0d0f15ba038e069852626c6eaa16fa10fda32b63` | `627bb116d37e21ed01dc806bfc6594c06ef54592` |
| `c65dd39496efc6d2de8a2d51ee11e63f61d3642e` | `1dd74fc545797af96d8c7d81510b98b611371d3c` |
| `ef46f2df00c4314326279ac79177cc62c07ec399` | `a2ebc6c990ece22bbb741b4e35c1b9f6c4e9dbde` |
| `9d890b5a4eeddf9fbb1a881462001ef4610259fd` | `aac7b787ab95dd32eadebb608ac2942056fc9962` |
| `3165116942ea978bb241af7df5bc85c8a58d31f5` | `75204ed05ea1c42d70ea5dc3a0c32f3990299a18` |
| `b30aacc157c3f06ab7c3fd2b7a72212efe141c39` | `a78c19774e7aaa5c1b93e66c3ab11317b59be1e8` |
| `27a6d6a1f520e7681ac1576f76b8ffe0763e05e2` | `5422d3c06ed9e48215854c843b9323f361f40206` |
| `c515d661596ec22615a29498d2d484df7c88bad7` | `f8b2435214cc0e80cff63ebe39abd4b031765389` |
| `5f9c0d6b541c45fa635e0ecfc1df53e78c5875ca` | `21f4ba1d3f3f29adc50357379748ebb1d582aadd` |
| `b79b37913cc1181dfc4294066b394f7da3e22879` | `10586d1dc0247f03c610821732afb0a57205d859` |
| `b79ebc647d8c0cc47a9dd673866094e1df83d457` | `5384672291bf7c8239b366de4f47e1aedc90b532` |
| `206bd380d17a594c3a11297dac5e9bc2f3633769` | `54c33471ff693b93b2290aec6c7367ec925c8909` |
| `0ed669609aa64acb704d06bd6f14115de21687ab` | `b2ef8049dc1bfe8e7205018f4a0c697aa4bed69d` |
| `dcd786651e4c8df0c7c926a0725e47dd1b2886ae` | `4ec68b61307cdaf7c0f7f34dd4d8a18a95c8c5da` |
| `fda65a071198f90462238ce42b46b3d1333a11cb` | `54f5bcb4339c1227937f3e658544bbb69a6231e6` |
| `a28eab49be8e168a28bd24434c7e6502f02141eb` | `8b4a9a9b15f0891184636652b1139e3c4f0d423c` |
| `8690f06bdd6d820f52fb46dd156d0c5930e513d1` | `5e571818821bad5db37309a5f43c791a4baee53d` |
| `64cb4645aea3c787151f74a938c62c6d608509f6` | `b6c6c06f40ef6e250b95c41634875fa17308e497` |
| `9e7dc54e522dd791f8ff29d337d60225afa9c588` | `a39d2de08b9bc867463787fe16dc5769e4054529` |
| `095961ebbeda9701a248f176325afaadb50c5347` | `0662fb941fa976c7c475d369881dc5b8d16da90c` |
| `1e263c49b6c6551b1520d05445a79ac20de020d7` | `0320969796424476b3a1ec9e53764518f26ac768` |
| `88b428e95d664e9b8d1b523df31696db81df3466` | `d64d48b533977501acb93628574559d810835abd` |
| `23b18004177a3c60bd21f7e2cfef9546c8fe1152` | `f27a44d8b2c38c70b3b9082bb6c11d80eacee508` |
| `d420f8f9259a56b17962f9f11a8061277b50f099` | `3ee894ceb480be499532c39dd62285547e71bee0` |
