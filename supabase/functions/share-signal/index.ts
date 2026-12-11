// V0.2.2 diagnostic-only. Gateway JWT verification remains enabled.
import { createProbeHandler, createScopedAdapter, validateScopedUrl } from "./scoped-db.js";
const mode = Deno.env.get("SHARE_MODE") || "disabled";
let probe;
if (mode === "diagnostic") {
  try {
    const url = validateScopedUrl(Deno.env.get("SHARE_DB_URL"), "yopweozdrvhfiiqohkwe");
    const { default: postgres } = await import("npm:postgres@3.4.7");
    const sql = postgres(url, {max:1,prepare:false,connect_timeout:5,idle_timeout:10,max_lifetime:60,ssl:{rejectUnauthorized:true}});
    probe = createScopedAdapter(sql).probe;
  } catch { /* fail closed; never log connection strings */ }
}
Deno.serve(createProbeHandler({mode,origin:"https://sosayouth.github.io",probeKey:Deno.env.get("SHARE_PROBE_KEY"),probe}));
