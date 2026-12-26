# v3.4.0: auction seller and artifact storage

- Added extension filtering, native and extension sorting, forecast sorting, OP star sorting and selected metric labels to the auction seller and storage deposit/withdraw pickers. Each context remembers its own filter and sort preferences.
- Auction seller/deposit: project the native readonly candidate view before native pagination. Keep native item objects, eligibility checks, click handlers and confirmation controls. Deposit select-all therefore uses the filtered candidates.
- Storage withdraw: filter/sort only the page already loaded by the game. Keep the native server page count and navigation. Label this scope explicitly. Do not fetch the remaining vault pages or perform storage/listing writes.
- Both classic and flex layouts supported, including the folded mobile sort dialog. Disabling the corresponding extension feature restores the native view.
- Keep mobile runtime below the legacy updater's 1 MiB limit by compacting the UI module during bundling. Desktop source remains readable.

## Verification

Public build #311: all 63 referenced UI components found; native readers pass; hidden titles remain 63 with no added, removed or renamed definitions. Public title/condition comparison notes are in the private local audit folder.

`tests/browser/artifact-pickers.cjs` runs classic/flex auction seller and storage fixtures in Chromium, Firefox and WebKit. Checks whole-source filtering before pagination, forecast versus current sort, page clamping, native select-all, independent deposit/withdraw settings, server pagination and unchanged source records. No extra storage API calls or transfers are performed. The user's vault was empty during the earlier live inspection, so populated withdrawals are covered with fixtures.

Live verification found the candidate computed was tracked inside the native modal's slot render, rather than the owning auction page effect. Bind through the toolbar's component ancestors and traverse computed dependencies breadth first. The regression fixture now includes a teleported modal slot and an unrelated deep reactive dependency chain. On the live page, 77,373 seller candidates were sorted by forecast AF/drop sum and filtered to one candidate at 700%; native count changed to 1 / 77,373 and the filter was reset afterward. Deposit and empty withdrawal views both connected correctly. No item was listed, selected for transfer or moved.

The local confirmation build is 3.4.0.2 so each local installation advances its version. The public PC/Android/iPhone release remains 3.4.0. All extension files other than that local manifest number are identical. Chrome's extension management reload was used to ensure this confirmation build was actually active.

## Fixed canvas clipping

Live home page showed document scroll 0 but an overflow-hidden outer main element at scrollTop 69. Its scaled 791 px canvas exceeded the available 766 px below the header and extension daily balance. Wheel scrolling cannot restore a hidden outer scroller.

Recover only that non-scrollable fixed canvas's outer offset. When the daily balance takes space below the native header, bound the canvas scale to the actual available width/height. Preserve content scrollers, focused draft inputs, normal scrolling layouts and the native unscaled layout option. `tests/browser/fixed-canvas.cjs` covers these cases in all three engines.

## Boss result navigation

Native build #311 uses the `リザルト` title in the classic timeline and `.fx-result__to-summary` in the flex layout. Include these controls in the existing skip function while preserving the independent setting, tutorial restrictions and manual log review after opening the summary. `tests/browser/result-skip.cjs` covers the current classic marker, compact text button and flex button in all engines.

The user requested v3.4.0 distribution after these changes; build and install using the repository scripts, then verify the deployed artifacts.
