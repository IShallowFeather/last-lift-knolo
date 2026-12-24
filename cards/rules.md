# Foxglove / Desk rules / 判讀規則

Use a single snapshot of the fictional venue. Consider observations at or before the chosen minute. For each link use the newest time. If equally recent reports disagree, mark it unknown. No report or an age of six minutes or more also means unknown. Do not carry a closure forward forever. Ignore stairs.

```json
{"card":"rules","expires":6,"exclude":["stairs"],"minutes":[0,6,12,15]}
```

Confirmed / 可通行. Give the fastest route consisting entirely of open links, even when a shorter route might exist. Durations are estimates at the snapshot. No forecast of continued availability is made.

Blocked / 已阻斷. Give a cut made of closed links. Even opening every unknown link would leave the destination disconnected.

Check / 待查證. Show a possible route only as a hypothesis. One staff call resolves one unknown link as either open or closed. Choose the first call that minimizes the worst-case number of calls to determine reachability. Replan after the answer. All calls have equal cost and freeze the same snapshot. The guarantee assumes one definitive answer per call.

A verified search can omit a card. Require the map, log and rules from the same image before recommending anything.
