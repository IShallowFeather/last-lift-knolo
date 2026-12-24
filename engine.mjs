// Pure model shared by the terminal demo and the offline inspector.
export function readCards(texts) {
  const cards = new Map();
  for (const text of texts) {
    const blocks = [...text.matchAll(/```json\s+([\s\S]*?)\s*```/g)];
    if (blocks.length !== 1) throw Error("Expected one data block per card");
    const data = JSON.parse(blocks[0][1]);
    if (cards.has(data.card)) throw Error("Duplicate card " + data.card);
    cards.set(data.card, data);
  }
  for (const key of ["map","log","rules"]) {
    if (!cards.has(key)) throw Error("Incomplete retrieval, missing " + key);
  }
  if (cards.size !== 3) throw Error("Unexpected card");
  const {links,start,goal} = cards.get("map");
  const {reports} = cards.get("log");
  const {expires,exclude,minutes} = cards.get("rules");
  const names = new Set(links.map(e => e[0]));
  const nodes = new Set(links.flatMap(([,a,b])=>[a,b]));
  if (!links.every(([name,a,b,cost,type]) => [name,a,b].every(s => typeof s === "string" && s)
      && a !== b && Number.isSafeInteger(cost) && cost > 0 && ["level","lift","stairs"].includes(type))
      || names.size !== links.length || start === goal || !nodes.has(start) || !nodes.has(goal))
    throw Error("Invalid map");
  if (!reports.every(([when,name,state]) => names.has(name) && Number.isSafeInteger(when)
      && when >= 0 && ["open","closed"].includes(state))) throw Error("Invalid report");
  if (!Number.isSafeInteger(expires) || expires < 1 || !Array.isArray(exclude)
      || exclude.length !== 1 || exclude[0] !== "stairs"
      || !Array.isArray(minutes) || !minutes.length
      || !minutes.every(m=>Number.isSafeInteger(m) && m>=0))
    throw Error("Invalid rules");
  const edges = links.filter(e => !exclude.includes(e[4]));
  // Exhaustive minimax is deliberate for this tiny demonstration.
  if (edges.length > 9) throw Error("Use a smaller demonstration graph");
  return {edges,start,goal,reports,expires,minutes};
}

export function snapshot({edges,reports,expires}, minute) {
  if (!Number.isSafeInteger(minute) || minute < 0) throw Error("Invalid minute");
  return edges.map(([name]) => {
    const rows = reports.filter(([at,key]) => key === name && at <= minute);
    if (!rows.length) return {value:"?",reason:"no report"};
    const last = Math.max(...rows.map(row => row[0]));
    const states = new Set(rows.filter(row => row[0] === last).map(row => row[2]));
    if (minute - last >= expires) return {value:"?",reason:"expired",at:last};
    if (states.size !== 1) return {value:"?",reason:"conflict",at:last};
    return {value:states.has("open") ? "+" : "-",reason:"reported",at:last};
  });
}

export function planner({edges,start,goal}) {
  // Here the state string is in map order. + open, - closed, ? unobserved.
  const change = (s,i,v) => s.slice(0,i) + v + s.slice(i+1);
  const memo = new Map();

  function walk(s, optimistic) {
    const queue = [{node:start, time:0, path:[]}];
    const seen = new Set();
    while (queue.length) {
      queue.sort((a,b) => a.time-b.time);
      const {node,time,path} = queue.shift();
      if (seen.has(node)) continue;
      seen.add(node);
      if (node === goal) return {route:{time,path}};
      edges.forEach(([,a,b,cost],i) => {
        if (s[i] === "-" || (!optimistic && s[i] === "?")) return;
        const next = a === node ? b : b === node ? a : undefined;
        if (next && !seen.has(next)) queue.push({node:next,time:time+cost,path:path.concat(i)});
      });
    }
    // Every edge leaving this optimistic component is known closed.
    const cut = edges.flatMap(([,a,b],i) => seen.has(a) !== seen.has(b) ? [i] : []);
    return {cut,side:[...seen]};
  }

  function plan(s) {
    if (typeof s !== "string" || s.length !== edges.length || /[^+?-]/.test(s)) throw Error("Invalid link states");
    if (memo.has(s)) return memo.get(s);
    const certain = walk(s,false);
    let answer;
    if (certain.route) {
      answer = {kind:"confirmed",calls:0,...certain};
    } else {
      const possible = walk(s,true);
      if (possible.cut) {
        answer = {kind:"blocked",calls:0,...possible};
      } else {
        let best = Infinity;
        const choices = [];
        for (let i=0; i<s.length; i++) {
          if (s[i] !== "?") continue;
          const open = plan(change(s,i,"+")).calls;
          const closed = plan(change(s,i,"-")).calls;
          const cost = 1 + Math.max(open,closed);
          best = Math.min(cost,best);
          choices.push({i,open,closed,cost});
        }
        // On equal worst cases prefer fewer calls in the better branch, then map order.
        choices.sort((a,b) => a.cost-b.cost || (a.open+a.closed)-(b.open+b.closed) || a.i-b.i);
        answer = {kind:"check",calls:best,ask:choices[0].i,choices,hypothesis:possible.route};
      }
    }
    memo.set(s,answer);
    return answer;
  }
  return plan;
}

export function describe(model, values, result) {
  const label = i => model.edges[i][0];
  const route = r => r.path.map(label).join(" / ") + " (" + r.time + " min)";
  if (result.kind === "confirmed") return "Confirmed via " + route(result.route);
  if (result.kind === "blocked") return "Blocked even if all unknowns open. Closed cut: " + result.cut.map(label).join(", ");
  const {open,closed} = result.choices[0];
  return "Check " + label(result.ask) + " first. At most " + result.calls +
    (result.calls===1?" call":" calls")+" including this one (open: " + open + " more, closed: " + closed +
    " more). Unconfirmed links on the fastest possible route: " +
    result.hypothesis.path.filter(i => values[i] === "?").map(label).join(", ");
}
