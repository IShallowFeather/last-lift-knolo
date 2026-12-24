import { readFileSync } from "node:fs";
import { describe, planner, readCards, snapshot } from "./engine.mjs";

const model = readCards(["map","log","rules"].map(name =>
  readFileSync(new URL("./cards/"+name+".md",import.meta.url),"utf8")));
const plan = planner(model);
for (const minute of model.minutes) {
  const s = snapshot(model,minute).map(x=>x.value).join("");
  console.log("09:" + String(minute).padStart(2,"0"), s, describe(model,s,plan(s)));
}
