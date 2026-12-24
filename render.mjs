// Build the offline app and its README illustration from the same snapshot.
import {readFileSync,writeFileSync} from "node:fs";
import {readCards,planner,snapshot} from "./engine.mjs";
import {venueSVG} from "./ui/venue.js";
const file = name => new URL("./"+name,import.meta.url);
const read = name => readFileSync(file(name),"utf8").replace(/\r\n/g,"\n");
const cards = ["map","log","rules"].map(k=>read("cards/"+k+".md"));
const engine = read("engine.mjs").replace(/^export /gm,"");
const proof = Object.fromEntries(["complete","short"].map(k=>{
  const output=JSON.parse(read("proof/"+k+"-output.json"));
  const {receipt}=JSON.parse(read("proof/"+k+".json"));
  const ids=receipt.queryResult.hits.map(h=>h.objectId);
  if(receipt.receiptId!==output.verify.receiptId || ids.length!==(k==="short"?2:3))
    throw Error("Inconsistent receipt "+k);
  return [k,{...output,ids}];
}));
if(proof.short.ids.some((id,i)=>id!==proof.complete.ids[i]))throw Error("Unexpected card order");
const payload = [
  engine, "const texts = "+JSON.stringify(cards)+";", "const proof = "+JSON.stringify(proof)+";",
  ...["venue","lab","app"].map(k=>read("ui/"+k+".js").replace(/^export /gm,""))
].join("\n");
if (/<\/script/i.test(payload)) throw Error("Unexpected end tag");
const updated = read("ui/layout.html").replace("/* style */",()=>read("ui/style.css")).replace("/* scripts */",()=>payload);
const model=readCards(cards);
const states=snapshot(model,6).map(item=>item.value).join("");
const gallery=venueSVG({states,result:planner(model)(states),zh:false})
  .replace("<defs>",'<rect width="1000" height="700" rx="28" fill="#f0f1e9"/><defs>')
  .replaceAll('role="button" tabindex="0" ','')
  .replace(/<style>.*?<\/style>/g,"");
for(const [name,body] of [["preview.html",updated],["gallery.svg",gallery]]) {
  if (process.argv.includes("--check")) {
    if (read(name)!==body) throw Error("Stale "+name+". Run node render.mjs");
  } else writeFileSync(file(name),body);
}
