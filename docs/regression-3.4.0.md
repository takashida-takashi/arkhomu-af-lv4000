# v3.4.0 regression verification

Release gate: no failed functional suite, browser scenario or current-native compatibility check. Deployment now depends on the native/browser regression workflow in addition to the package build. A failed job prevents publication.

| Area | Verification |
| --- | --- |
| AF effects, forecasts, OP evaluation, filters and favorites | Unit suites for effects, variants, favorites, forecast target, OP insights and native sort stability; live 77,373-candidate auction sort/filter |
| Enhancement and gacha | Cost/potion, inventory, native binding, set filling and clipboard calculator suites; standalone potion2 material/success/gain/fee checks and responsive UI switching in all engines |
| Exploration and batch results | Priority, current layout, favorites, positioning and large-list suites; all browser engines, 10,001 AF plus 50,000 inventory entries |
| Boss log skip | Current classic title, compact button and flex result button; standalone OFF and manual log review; all browser engines |
| Auction seller and vault | Classic/flex teleported modal fixtures, native selection/pagination, forecast toggling, persistence and source integrity; live deposit/empty withdrawal checks |
| Guild dungeon filtering, hiding and tags | Field, persistence, global order, revision, tags, batch/road-loss unit suites and classic/flex browser scenarios |
| Training, boxes and sharing/copy | Planner limits/data, skill sets/sources/order/share, account/monster guards, public stat copy, member actions and cross-engine share/copy smoke scenarios |
| Expedition and first-clear stamina rewards | Time/repeats and exhaustive optimality against small independent enumeration, stocks, multi-stat minimums/fractional gains, first-clear resource isolation, balances and unlock/account isolation |
| Notifications, settings, display and updates | Shop/midnight, settings storage, popup dismiss, display timeout, game update, desktop/userscript updater and reader-loading suites |
| Fixed desktop canvas | All browser engines: hidden outer offset, true viewport fitting, content scrolling, drafts, resizing, native unscaled option and normal scroll layout |
| Current game data | Public build #311: 1,230 modules, 63 / 63 referenced components, three data readers; hidden titles remain 63 |
| Distribution | PC archive manifest/hash, runtime version/hash/size, Android/iPhone embedded runtime parity, download consent and guide/release notes |

Browser environments are Chromium with the PC extension, Firefox with the Android userscript and a mobile viewport, and WebKit with the Safari userscript and a mobile viewport. These are automated engine environments, not physical phone hardware. Live PC checks complement the fixtures; real transactions and resource-consuming gameplay are not used as regression tests.

Final local validation: 108 JavaScript syntax checks and 48 unit suites. All seven extension browser suites passed in each engine; the later standalone calculator addition also passed its eighth browser suite in all engines. Detailed local package/native reports are kept in ignored `dist/` files. CI reruns all eight browser suites before publication.
