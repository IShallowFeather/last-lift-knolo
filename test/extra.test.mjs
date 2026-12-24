import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {planner, readCards, snapshot} from "../engine.mjs";
import {llTally} from "../ui/lab.js";
import {venueSVG} from "../ui/venue.js";

const read = file => readFileSync(new URL("../" + file, import.meta.url));
const json = name => JSON.parse(read("proof/" + name + ".json"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const cards = ["map", "log", "rules"].map(k => read("cards/" + k + ".md").toString());
const model = readCards(cards);
const plan = planner(model);
const at = minute => snapshot(model, minute).map(x => x.value).join("");

test("reuse the same three-card format for a station and a two-minute expiry", () => {
  // A different topology with parallel links and a lift traversed in reverse.
  const station = readCards([
    {card:"map", start:"Tram", goal:"Rail", links:[
      ["Walkway","Tram","Rail",7,"level"],
      ["Tunnel","Tram","Rail",4,"level"],
      ["Steps","Tram","Rail",1,"stairs"],
      ["Elevator","Rail","Tram",3,"lift"]
    ]},
    {card:"log", reports:[
      [0,"Elevator","open"], [0,"Steps","open"],
      [1,"Tunnel","open"], [2,"Walkway","closed"], [3,"Elevator","closed"]
    ]},
    {card:"rules", expires:2, exclude:["stairs"], minutes:[0,2,3]}
  ].map(data => ["```json", JSON.stringify(data), "```"].join("\n")));
  const decide = planner(station);
  const [first, second, third] = station.minutes.map(minute =>
    decide(snapshot(station, minute).map(x => x.value).join("")));
  assert.deepEqual(first.route, {time:3, path:[2]});
  assert.deepEqual(second.route, {time:4, path:[1]});
  assert.equal(third.kind, "check");
  assert.equal(third.ask, 1);
  assert.equal(third.calls, 1);
});

test("an incorrect endpoint or replay schedule must not become a route verdict", () => {
  function edited(index, patch) {
    return cards.map((card, i) => i === index
      ? card.replace(/(```json\s+)([\s\S]*?)(\s*```)/,
          (_, prefix, body, suffix) => prefix + JSON.stringify({...JSON.parse(body), ...patch}) + suffix)
      : card);
  }
  for (const patch of [{start:"Gaet"}, {goal:"Prnit"}, {goal:null}]) {
    assert.throws(() => readCards(edited(0, patch)), /Invalid map/);
  }
  for (const minutes of [null, [], [0,-1], [1.5], ["6"], "0,6"]) {
    assert.throws(() => readCards(edited(2, {minutes})), /Invalid rules/);
  }
});

test("both saved citations point to their own bundle and the same image", () => {
  // Dependency-free file checks. The actual Knolo receipt replay is in replay.mjs.
  const {sha256, stateRoot} = json("pin");
  assert.equal(sha(read("proof/foxglove.v5")), sha256);
  const pack = {byteSha256:sha256, stateRoot};
  for (const [name, limit] of [["complete", 3], ["short", 2]]) {
    const {verify, cite} = json(name + "-output");
    const {receipt} = json(name);
    assert.equal(cite.bundleSha256, "sha256-" + sha(read("proof/" + name + ".json")));
    assert.deepEqual(cite.pack, pack);
    assert.equal(verify.receiptId, receipt.receiptId);
    assert.equal(verify.byteSha256, sha256);
    assert.equal(verify.stateRoot, stateRoot);
    assert.equal(receipt.queryResult.plan.limit, limit);
    assert.equal(receipt.returned.length, limit);
  }
  const full = json("complete").receipt;
  const short = json("short").receipt;
  assert.equal(short.query, full.query);
  assert.deepEqual(short.returned, full.returned.slice(0, 2));
});

function* completions(s) {
  if (!s.includes("?")) {
    yield s;
    return;
  }
  for (const value of ["+", "-"]) yield* completions(s.replace("?", value));
}

// A call reveals only the requested link. Certify the terminal answer from
// what the caller has learned, even when the hidden world has a faster path.
function play(s, world, first) {
  let calls = 0;
  while (plan(s).kind === "check") {
    const i = calls === 0 && first !== undefined ? first : plan(s).ask;
    assert.equal(s[i], "?");
    s = s.slice(0, i) + world[i] + s.slice(i + 1);
    calls++;
  }
  const answer = plan(s);
  if (answer.kind === "confirmed") {
    let node = model.start;
    let time = 0;
    for (const i of answer.route.path) {
      const [, a, b, minutes] = model.edges[i];
      assert.equal(s[i], "+");
      assert.ok(a === node || b === node);
      node = node === a ? b : a;
      time += minutes;
    }
    assert.equal(node, model.goal);
    assert.equal(time, answer.route.time);
  } else {
    assert.equal(answer.kind, "blocked");
    const side = new Set(answer.side);
    assert.ok(side.has(model.start) && !side.has(model.goal));
    const crossing = model.edges.flatMap(([,a,b], i) => side.has(a) !== side.has(b) ? [i] : []);
    assert.deepEqual(answer.cut, crossing);
    assert.ok(crossing.every(i => s[i] === "-"));
  }
  return calls;
}

test("all 16,384 snapshot/world pairs terminate with a checkable route or cut", () => {
  let plays = 0;
  for (let n = 0; n < 3 ** 7; n++) {
    const s = n.toString(3).padStart(7, "0").replace(/\d/g, d => "+-?"[d]);
    let worst = 0;
    for (const world of completions(s)) {
      worst = Math.max(worst, play(s, world));
      plays++;
    }
    assert.equal(worst, plan(s).calls, s);
  }
  assert.equal(plays, 4 ** 7);
});

test("09:06: compare each first call across the same eight possible worlds", () => {
  const s = at(6);
  const histogram = {};
  for (const {i} of plan(s).choices) {
    const bins = [0, 0, 0];
    for (const world of completions(s)) bins[play(s, world, i) - 1]++;
    histogram[model.edges[i][0]] = bins;
  }
  // Bins count worlds resolving in one, two or three calls respectively.
  assert.deepEqual(histogram, {"East lift":[4,2,2], "West lift":[0,6,2], Gallery:[0,6,2]});
});

test("the decision lab counts every compatible world for every offered first call", () => {
  for (let n=0; n<3**7; n++) {
    const s=n.toString(3).padStart(7,"0").replace(/\d/g,d=>"+-?"[d]);
    for (const {i} of plan(s).choices??[]) {
      const bins=Array(8).fill(0);
      let total=0;
      for (const world of completions(s)) {
        const count=play(s,world,i);
        bins[count]++;
        total+=count;
      }
      assert.deepEqual(llTally(plan,s,i),{bins,total});
    }
  }
});

test("each bilingual floor plan has seven keyboard targets in map order", () => {
  for (const minute of model.minutes) {
    const states=at(minute);
    for (const zh of [true,false]) {
      const svg=venueSVG({states,result:plan(states),zh});
      const targets=[...svg.matchAll(/data-edge="(\d+)" role="button" tabindex="0" aria-label="([^"]+)"/g)];
      assert.deepEqual(targets.map(m=>Number(m[1])),[0,1,2,3,4,5,6]);
      assert.match(targets[4][2],zh?/東電梯/:/East lift/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    }
  }
});
