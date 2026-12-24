import { readFileSync } from "node:fs";
import { describe, planner, readCards, snapshot } from "./engine.mjs";

const model = readCards(["map","log","rules"].map(name =>
  readFileSync(new URL("./cards/"+name+".md",import.meta.url),"utf8")));
const plan = planner(model);
if (process.argv.includes("--compare")) {
  // Local sensitivity check on the original log, separate from the verified searches.
  for(const expires of [model.expires,model.expires+1]) {
    const state=snapshot({...model,expires},6).map(x=>x.value).join("");
    const result=plan(state);
    const label=expires===model.expires?"recorded":"hypothetical";
    console.log("09:06",expires+" min",label,state,describe(model,state,result));
  }
} else {
  for (const minute of model.minutes) {
    const s = snapshot(model,minute).map(x=>x.value).join("");
    console.log("09:" + String(minute).padStart(2,"0"), s, describe(model,s,plan(s)));
  }
}
