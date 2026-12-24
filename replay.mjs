import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {buildBox, exportBox} from "@knolo/box";
import {withMcp} from "./mcp.mjs";
import {readCards, planner, snapshot, describe} from "./engine.mjs";

const root = fileURLToPath(new URL(".",import.meta.url));
const proof = path.join(root,"proof");
const image = path.join(proof,"foxglove.v5");
const cli = path.join(root,"node_modules/@knolo/cli/bin/knolo.mjs");
const read = file => JSON.parse(readFileSync(file,"utf8"));
const write = (file,value) => writeFileSync(file,JSON.stringify(value,null,2)+"\n",{flag:"wx"});
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,"receipt",...args],
  {cwd:root,encoding:"utf8",timeout:20000}));
const pinOf = ({sha256,stateRoot}) => ({sha256,stateRoot});
const cases = [["complete",3],["short",2]];

function inspect(file,pack,pin,limit) {
  const verify = run("verify",file,"--pack",pack);
  const cite = run("cite",file,"--pack",pack);
  assert.equal(verify.ok,true);
  assert.equal(verify.decision,"allow");
  assert.equal(verify.integrity,"record-and-replay");
  assert.equal(verify.byteSha256,pin.sha256);
  assert.equal(verify.stateRoot,pin.stateRoot);
  assert.equal(cite.pack.byteSha256,pin.sha256);
  assert.equal(cite.pack.stateRoot,pin.stateRoot);
  const record = read(file).receipt;
  assert.equal(record.query,"Foxglove");
  assert.equal(record.hitCount,limit);
  assert.equal(record.queryResult.plan.limit,limit);
  return {verify,cite};
}

function checkSaved() {
  const pin = read(path.join(proof,"pin.json"));
  for (const [name,limit] of cases) {
    const actual = inspect(path.join(proof,name+".json"),image,pin,limit);
    assert.deepEqual(actual,read(path.join(proof,name+"-output.json")));
    console.log(name,JSON.stringify(actual,null,2));
  }
}

async function rebuild(scratch,record) {
  const output = path.join(scratch,"box");
  // Only the three authored public files enter the workspace that Box sees.
  const home = path.join(scratch,"public");
  const cards = path.join(home,"cards");
  mkdirSync(cards,{recursive:true});
  for (const name of ["map.md","rules.md","log.md"]) {
    const body = readFileSync(path.join(root,"cards",name),"utf8").replace(/\r\n/g,"\n");
    writeFileSync(path.join(cards,name),body);
  }
  const config = {grokHome:home,output,agents:["box"],scopes:{
    files:{roots:[cards]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}
  }};
  const built = await buildBox(config);
  assert.deepEqual(built.skipped,[]);
  assert.deepEqual(Object.keys(built.scopes),["files"]);
  const pin = pinOf(built.scopes.files);
  const exported = await exportBox({config,out:path.join(scratch,"export"),
    license:"Apache-2.0",scopes:["files"]});
  assert.equal(exported.ok,true);
  assert.deepEqual(exported.findings,[]);
  assert.equal(exported.images[0].chunks,3);
  const pack = exported.images[0].path;
  if (record) {
    mkdirSync(proof);
    write(path.join(proof,"pin.json"),pin);
    writeFileSync(image,readFileSync(pack),{flag:"wx"});
    writeFileSync(path.join(proof,"policy.json"),readFileSync(path.join(output,"policy.json")),{flag:"wx"});
  } else {
    assert.deepEqual(pin,read(path.join(proof,"pin.json")));
    assert.deepEqual(readFileSync(pack),readFileSync(image));
    assert.deepEqual(read(path.join(output,"policy.json")),read(path.join(proof,"policy.json")));
  }
  console.log("Rebuilt",pin);
  const mount = path.join(output,"knolo-mcp.json");
  await withMcp(mount,async call => {
    for (const [name,limit] of cases) {
      const {hits,receipts} = await call("knolo_search",{query:"Foxglove",limit});
      assert.equal(hits.length,limit);
      assert.equal(receipts.length,1);
      const bundle = path.join(record ? proof : scratch,name+".json");
      run("export",receipts[0].receiptId,"--config",mount,"--out",bundle);
      const actual = inspect(bundle,pack,pin,limit);
      if (record) write(path.join(proof,name+"-output.json"),actual);
      const saved = read(path.join(proof,name+".json")).receipt;
      const ids = hits.map(hit => hit.objectId);
      assert.deepEqual(ids,saved.queryResult.hits.map(hit=>hit.objectId));
      const texts = [];
      for (const {imageId,objectId,stateRoot} of hits) {
        assert.equal(stateRoot,pin.stateRoot);
        const obj = await call("knolo_get",{imageId,objectId,stateRoot});
        assert.equal(obj.objectId,objectId);
        // Box adds a source and a line locator to each single-chunk card.
        const key = ["map","log","rules"][texts.length];
        const source = readFileSync(path.join(cards,key+".md"),"utf8");
        const prefix = obj.content.match(/^source: cards\/(\w+)\.md\nlocator: lines 1-\d+\n\n/);
        assert.equal(prefix?.[1],key,"Unexpected card or order");
        assert.equal(obj.content.slice(prefix[0].length).trimEnd(),source.trimEnd(),"Card differs from "+key);
        texts.push(obj.content);
      }
      console.log(name,"receipt verified",actual.verify.receiptId,limit,"cards");
      if (name === "short") {
        assert.throws(()=>readCards(texts),/Incomplete retrieval, missing rules/);
        console.log("  Abstain. Missing rules despite a valid receipt.");
        continue;
      }
      // Compute from the returned objects, never falling back to the local cards.
      const model = readCards(texts);
      const plan = planner(model);
      const trace = model.minutes.map(minute => {
        const observations = snapshot(model,minute);
        const s = observations.map(o=>o.value).join("");
        const result = plan(s);
        console.log("  09:"+String(minute).padStart(2,"0"),describe(model,s,result));
        return {minute,states:s,result};
      });
      const file = path.join(proof,"decisions.json");
      if (record) write(file,trace);
      else assert.deepEqual(trace,read(file));
    }
  });
}

const mode = process.argv[2];
if (mode === "--verify") checkSaved();
else {
  if (mode !== undefined && mode !== "--record") throw Error("Expected --verify or --record");
  const scratch = mkdtempSync(path.join(root,".run-"));
  try {
    await rebuild(scratch,mode === "--record");
  } finally {
    rmSync(scratch,{recursive:true,force:true});
  }
  checkSaved();
}
