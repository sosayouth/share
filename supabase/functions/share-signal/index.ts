// V0.2.0 shared-project staging. No credentials, no database calls.
import { createHandler } from "./handler.js";
Deno.serve(createHandler({enabled:false}));
