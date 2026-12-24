import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";

// Small stdio-only client. Send requests in order and match replies by id.
export async function withMcp(config, work) {
  const entry = fileURLToPath(new URL("./node_modules/@knolo/mcp/bin/knolo-mcp.mjs",import.meta.url));
  const server = spawn(process.execPath,[entry,"--config",config],{stdio:["pipe","pipe","inherit"]});
  const lines = createInterface({input:server.stdout,crlfDelay:Infinity});
  const replies = lines[Symbol.asyncIterator]();
  const timeout = setTimeout(()=>server.kill(),30000);
  let id=0;
  function send(msg) {
    server.stdin.write(JSON.stringify({jsonrpc:"2.0",...msg})+"\n");
  }
  async function request(method,params) {
    send({id:++id,method,params});
    while (true) {
      const {value,done} = await replies.next();
      if (done) throw Error("Knolo MCP stopped before replying");
      const response = JSON.parse(value);
      if (response.id === undefined) continue;
      if (response.id !== id || response.error) throw Error(JSON.stringify(response));
      return response.result;
    }
  }
  try {
    await request("initialize",{protocolVersion:"2025-06-18",capabilities:{},
      clientInfo:{name:"last-lift",version:"1.0.0"}});
    send({method:"notifications/initialized"});
    return await work(async (name,args) => {
      const result = await request("tools/call",{name,arguments:args});
      if (result.isError) throw Error(result.content[0].text);
      return result.structuredContent ?? JSON.parse(result.content[0].text);
    });
  } finally {
    clearTimeout(timeout);
    lines.close();
    server.stdin.end();
    server.kill();
  }
}
