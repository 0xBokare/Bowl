import { Socket } from "node:net";
import { pathToFileURL } from "node:url";
import { once } from "node:events";
let channel;
export async function checkpointIf(condition, line, variables) {
  if (typeof condition !== "boolean") throw TypeError("Pass a boolean condition");
  if (condition) await checkpoint(line, variables);
}
export async function checkpoint(line, variables) {
  if (process.env.BOWL_CHECKPOINT !== "1") throw Error("Use Run File in Bowl");
  channel ??= new Socket({ fd: 5 });
  channel.ref();
  try {
    const types = Object.entries(variables).map(([key, v]) => {
      const kind = Array.isArray(v) ? "array" : v === null ? "null" :
        ["string", "number", "boolean"].includes(typeof v) ? typeof v : "object";
      return key + ":" + kind;
    });
    const reply = once(channel, "data");
    channel.write(JSON.stringify({ line, types }) + "\n");
    if (String((await reply)[0]) !== "continue\n") throw Error("Checkpoint cancelled");
  } finally { channel.unref(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const scores = [75, 81];
  await checkpoint(26, { scores });
  console.log("Average", scores.reduce((a, b) => a + b) / scores.length);
}
