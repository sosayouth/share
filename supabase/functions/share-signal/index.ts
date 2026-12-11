// Deployment intentionally not configured. Set verify_jwt=false only for this
// dedicated function after review; it validates capability tokens itself.
import { createHandler, createRpc } from "./handler.js";
const enabled = Deno.env.get("SHARE_ENABLED") === "1";
const hostSecret = Deno.env.get("SHARE_HOST_SECRET");
const origin = Deno.env.get("SHARE_ORIGIN");
let rpc;
if (enabled) {
  rpc = createRpc({url: Deno.env.get("SUPABASE_URL"), key: Deno.env.get("SHARE_RPC_KEY")});
}
Deno.serve(createHandler({enabled,hostSecret,origin,rpc}));
