const fs = require("node:fs"), path = require("node:path"), { spawnSync } = require("node:child_process");
const project = path.resolve(__dirname, "..");
function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: project, encoding: "utf8", timeout: 120_000 });
  if (result.status !== 0) { console.error(args.join(" "), result.stdout, result.stderr, result.error ?? "");process.exit(1); }
}
let syntax = 0;
for (const dir of ["extension", "scripts", "guide", "calculator", "tests"]) for (const file of fs.readdirSync(path.join(project, dir)).filter(name => /\.(?:js|cjs)$/.test(name))) {
  run(["--check", path.join(dir, file)]);syntax++;
}
const tests = fs.readdirSync(path.join(project, "tests")).filter(file => file.endsWith(".cjs")).sort();
for (const file of tests) { run([path.join("tests", file)]);console.log("Passed " + file); }
console.log(`${syntax} syntax checks and ${tests.length} test suites passed.`);
