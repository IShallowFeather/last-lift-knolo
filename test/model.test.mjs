import {test} from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {planner,readCards,snapshot} from "../engine.mjs";

const cards = ["map","log","rules"].map(k => readFileSync(new URL("../cards/"+k+".md",import.meta.url),"utf8"));
const model = readCards(cards);
const plan = planner(model);
const states = minute => snapshot(model,minute).map(r=>r.value).join("");

test("the three distinct cards are mandatory, order is irrelevant",()=>{
  assert.deepEqual(readCards([...cards].reverse()),model);
  for (let i=0;i<3;i++) assert.throws(()=>readCards(cards.filter((_,j)=>j!==i)),/Incomplete/);
  assert.throws(()=>readCards([cards[0],...cards]),/Duplicate/);
  assert.throws(()=>readCards(["invalid"]),/data block/);
});

test("the exact expiry boundary and equal-time dissent both require another observation",()=>{
  assert.equal(states(4),"++++-+-");
  assert.equal(states(5),"++-+-+-");
  assert.equal(snapshot(model,5)[1].value,"+");
  assert.equal(states(6),"+??+?+-");
  const six = snapshot(model,6);
  assert.equal(six[1].reason,"expired");
  assert.equal(six[2].reason,"conflict");
  assert.deepEqual(snapshot({...model,reports:[...model.reports].reverse()},6),six);
  assert.equal(snapshot({...model,reports:[]},6)[1].reason,"no report");
  assert.throws(()=>snapshot(model,-1),/minute/);
});

test("a tempting staircase, a stale lift and a later detour",()=>{
  assert.equal(model.edges.length,7);
  assert.equal(plan(states(0)).route.time,6);
  const middle = plan(states(6));
  assert.equal(middle.ask,4);
  assert.deepEqual(middle.choices[0],{i:4,open:0,closed:2,cost:3});
  assert.equal(plan("+??+++-").route.time,8);
  assert.equal(plan("+??+-+-").kind,"check");
  assert.deepEqual(plan(states(12)).cut,[1,4]);
  assert.deepEqual(plan(states(15)).route,{time:8,path:[3,4,6,2]});
  assert.throws(()=>plan("+++++++?"),/Invalid/);
});

// Independent oracle for this specific venue. List every simple path by hand.
// Never call the planner to determine whether a complete world is passable.
const routes = [
  {path:[0,1,2],time:6}, {path:[3,4,5],time:8},
  {path:[0,1,6,5],time:8}, {path:[3,4,6,2],time:8}
];
const worlds = Array.from({length:128},(_,mask)=>{
  const bits = Array.from({length:7},(_,i)=>mask >> i & 1 ? "+" : "-");
  return {bits,yes:routes.some(({path})=>path.every(i=>bits[i]==="+"))};
});
function depth(rows, k) {
  if (rows.every(row=>row.yes===rows[0].yes)) return 0;
  if (k===0) return Infinity;
  let best = Infinity;
  for (let i=0;i<7;i++) {
    const up = rows.filter(r=>r.bits[i]==="+");
    if (!up.length || up.length===rows.length) continue;
    const down = rows.filter(r=>r.bits[i]==="-");
    const d = 1 + Math.max(depth(up,k-1),depth(down,k-1));
    best = Math.min(best,d);
    if (best===1) break;
  }
  return best;
}
test("all 2,187 snapshots agree with the 128 complete worlds and the call bound is optimal",()=>{
  const counts = {confirmed:0,blocked:0,check:0};
  for(let n=0;n<3**7;n++) {
    const s = n.toString(3).padStart(7,"0").replace(/\d/g,d=>"+-?"[d]);
    const compatible = worlds.filter(row=>row.bits.every((v,i)=>s[i]==="?"||v===s[i]));
    const yes = compatible.filter(row=>row.yes).length;
    const expected = !yes ? "blocked" : yes===compatible.length ? "confirmed" : "check";
    const result = plan(s);
    assert.equal(result.kind,expected,s);
    counts[result.kind]++;
    if (expected==="blocked") {
      assert.ok(result.cut.every(i=>s[i]==="-"),s);
      assert.ok(routes.every(r=>r.path.some(i=>result.cut.includes(i))),s);
      continue;
    }
    const confirmed = expected==="confirmed";
    const eligible = routes.filter(r=>r.path.every(i=>confirmed ? s[i]==="+" : s[i]!=="-"));
    const chosen = confirmed ? result.route : result.hypothesis;
    assert.equal(chosen.time,Math.min(...eligible.map(x=>x.time)),s);
    assert.ok(eligible.some(r=>r.path.join()===chosen.path.join()),s);
    if (!confirmed) {
      const i = result.ask;
      assert.equal(s[i],"?",s);
      const child = v=>plan(s.slice(0,i)+v+s.slice(i+1)).calls;
      assert.equal(result.calls,1+Math.max(child("+"),child("-")),s);
      // No shallower policy can answer every compatible completion.
      assert.equal(depth(compatible,result.calls-1),Infinity,s);
    }
  }
  console.log("Exhaustive cases",counts);
});
