// V0.2.3: administrator-dashboard-only diagnostic; no public room operations.
// The legacy service-role key is compared for authorization only, never used for database access.
import { createScopedAdapter, validateScopedUrl } from "./scoped-db.js";
import { adminDiagnostic } from "./admin-diagnostic.js";
const mode = Deno.env.get("SHARE_MODE") || "disabled";
let probe;
let configStatus = "DB_URL_INVALID";
if (mode === "diagnostic") {
  try {
    const url = validateScopedUrl(Deno.env.get("SHARE_DB_URL"), "yopweozdrvhfiiqohkwe");
    configStatus = "DRIVER_INIT";
    const { default: postgres } = await import("npm:postgres@3.4.7");
    const sql = postgres(url, {max:1,prepare:false,connect_timeout:5,idle_timeout:10,max_lifetime:60,ssl:{rejectUnauthorized:true}});
    probe = createScopedAdapter(sql).probe;
  } catch { /* fail closed, no raw error logging */ }
}
Deno.serve(adminDiagnostic({mode,adminKey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),probe,configStatus}));
