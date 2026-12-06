// Bundles the Supabase client library into one file the app can load with no build step
// and without fetching code from another server at runtime. Run: npm run vendor
import { build } from "esbuild";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("node_modules/@supabase/supabase-js/package.json", "utf8"));
await build({
  stdin: { contents: 'export { createClient } from "@supabase/supabase-js";', resolveDir: ".", loader: "js" },
  bundle: true, format: "esm", platform: "browser", target: "es2020", minify: true,
  outfile: "src/vendor/supabase.js",
  banner: { js: `// @supabase/supabase-js ${version}, bundled by scripts/vendor-supabase.mjs (MIT license). Do not edit by hand.` },
});
console.log("src/vendor/supabase.js written for supabase-js", version);
