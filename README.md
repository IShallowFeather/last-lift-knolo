# Last Lift

**Can we reach the print show without stairs?** At 09:06 the West lift's last report has just expired. Two volunteers disagree about the gallery. The quickest possible route goes west. The first call should go east.

<p align="center"><img src="gallery.svg" width="680" alt="Foxglove Gallery at 09:06. Both lifts and the western gallery need checking. The eastern terrace is open and the bridge is closed."></p>

**Try it offline** · Save [preview.html](preview.html) using GitHub’s **Download raw file** button and open the file in your browser. English and 繁體中文 are built in.

1. At **09:06**, choose **Open**. The east path lights up. Choose **Reset**, then **Closed**. Which link needs checking next? Select any number on the map to inspect or replace its report.
2. Reset and open **Decision lab**. Try the West lift first, then follow either reply. These trials leave the map unchanged.
3. Change **Limit 3** to **Limit 2**. Both Knolo receipts verified, yet only one search returned enough information to decide. Open a card to see its source text and object ID.

[Knolo challenge, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294) · This small Knowledge Image demonstrates how a host can check completeness after retrieval. The gallery and reports are fictional. A snapshot cannot predict whether a link stays open during a journey. The browser reads embedded data and saved CLI output. Run the local MCP replay to verify them independently.

## Replay in a clean checkout

Use Node.js 20.19+ with npm and a writable local filesystem supporting hard links. The first two commands use Node alone. The locked dependency install is the only step needing network access on an empty cache.

```sh
node demo.mjs
node --test
npm ci --ignore-scripts --no-fund --no-audit
npm run verify
npm run replay
node render.mjs --check
```

`verify` checks the two saved bundles and compares the actual CLI output with the saved JSON. `replay` also rebuilds the image from an explicit allowlist in an empty scratch directory, compares all bytes, starts the published MCP stdio server, repeats both searches and reads each returned object with `knolo_get`. It exports, verifies and cites each fresh receipt, checks the ordered hit IDs and recomputes the four [decisions](proof/decisions.json) from the retrieved bodies. Receipt IDs and timings can change. The pin, returned object IDs and decisions must match. No account, model, credentials or remote inference required.

## One query, two valid receipts

The keyword is `Foxglove`. A valid receipt attests to the recorded retrieval. Whether the returned set can answer the user's question is a separate check.

| Limit | Returned cards | CLI verification | Agent action |
|---|---|---|---|
| 3 | [Map](cards/map.md), [log](cards/log.md), [rules](cards/rules.md) | [allow](proof/complete-output.json) | Evaluate the snapshot |
| 2 | Map and log | [allow](proof/short-output.json) | Abstain because the rules are missing |

The map already rules out stairs. What the shorter search cannot tell us is how long a report remains usable or what to do when equally recent observations disagree. The replay never fills that gap by reading local cards.

**Why does one missing rule matter?** Run `node demo.mjs --compare`. Use the original 09:06 log and keep the conflict rule fixed. Only the six-minute lifetime is in the pack. The second row is a hypothetical alternative to show the cost of guessing.

| Report lifetime | West lift | East lift | First check | Worst case |
|---|---|---|---|---|
| 6 minutes, recorded | Expired | Expired | East lift | 3 calls |
| 7 minutes, hypothetical | Open | Closed | Gallery | 1 call |

Both decisions use the same map and log. At seven minutes the 09:00 observations still count, so only the conflicting Gallery reports matter. An agent lacking the policy must abstain.

**Pinned artifact** · [foxglove.v5](proof/foxglove.v5) · [policy](proof/policy.json) · [pin](proof/pin.json)

```text
sha256     9cffd7f8428a99f6383e33c0aa414a6ba2468a337929e6639f8acb7f5982809a
stateRoot  sha256-d584b680be1dd6c2a89255707540271ae1496903aebd0619f8dedaf5d881fcf9
```

To inspect the second search, substitute `short.json` for `complete.json` in both commands.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/complete.json --pack proof/foxglove.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/complete.json --pack proof/foxglove.v5
```

## A route, a question or a cut

| Time | Result | Evidence |
|---|---|---|
| 09:00 | Confirmed · 6 min | Foyer → West lift → Gallery |
| 09:06 | Check East lift | One answer can immediately establish the 8-minute east path. The west route needs two confirmations. |
| 09:12 | Blocked | Both lifts are closed. Opening every unknown link still leaves the floors disconnected. |
| 09:15 | Confirmed · 8 min | Cafe → East lift → Bridge → Gallery. The terrace is closed. |

[The planner](engine.mjs) runs shortest path first on open links, then on open plus unknown links. If the second walk fails, every edge crossing out of its reachable side is closed. Otherwise, when the first walk failed, one staff call resolves one unknown edge. For each candidate, take one plus the worse of its two remaining call counts. Minimize that value. Break ties by the better branch, then by map order. At 09:06 all three first calls tie at three in the worst case. Only East lift has a best case of one call.

| First call at 09:06 | Done in 1 call | Done in 2 | Done in 3 | Total calls |
|---|---:|---:|---:|---:|
| East lift | 4 | 2 | 2 | 14 |
| West lift | 0 | 6 | 2 | 18 |
| Gallery | 0 | 6 | 2 | 18 |

Each of the eight possible configurations counts once. After the first call the planner chooses the remaining calls. The totals illustrate the trade-off without assuming real-world probabilities.

[Model tests](test/model.test.mjs) use an independent list of the four simple paths and all 128 fully observed worlds. Over all 2,187 states they check 191 confirmed routes, 923 closed cuts and 1,073 decisions to ask. For every undecided state the tests also rule out a shallower decision tree. [Scenario tests](test/extra.test.mjs) play out all 16,384 compatible snapshot and world pairs and check every first-call chart in the lab. This exhaustive method assumes equal call costs and a frozen snapshot. It is intended for small teaching graphs.

To reuse the planner, see the station example in [the tests](test/extra.test.mjs). For a new Foxglove fixture, adapt the reports in a fresh copy without a `proof/` directory. Use `node replay.mjs --record` to create a new evidence set and `node render.mjs` to refresh the app and illustration. The replay expects single-chunk cards in map, log, rules order. The map, translated labels and tests are specific to this gallery.

## Attribution

Original code, fictional data, documentation and generated example artifacts are provided under [Apache-2.0](LICENSE). OpenAI Codex produced and tested this entry with the entrant's authorization. Knolo and other dependencies retain their own licenses. Only the three fictional cards enter the image.
