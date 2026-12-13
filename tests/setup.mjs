// `server-only` is aliased by Next at build time and is not a real package.
// Resolve it to an empty module so server-side libs can be unit tested.
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  return next(spec, ctx);
}`));
