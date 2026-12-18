// Tests for `mkt version --merged` (CI bumps after merge) and `mkt version --check-unbumped` (PR guard).
// Each test builds a throwaway marketplace repo with its own copy of tools/mkt.mjs (mkt finds its
// repo root from its own path) and runs it the way CI does.
// Run: node --test tests/mkt/version.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

const MKT = join(dirname(dirname(dirname(fileURLToPath(import.meta.url)))), "tools", "mkt.mjs");
const ENV = {
  ...process.env, PR_TITLE: "",
  GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com",
  GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
};

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "mkt-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
  const json = rel => JSON.parse(readFileSync(join(root, rel), "utf8"));
  const read = rel => readFileSync(join(root, rel), "utf8");
  const git = (...args) => execFileSync("git", args, { cwd: root, env: ENV, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const mkt = (...args) => {
    const r = spawnSync("node", [join(root, "tools", "mkt.mjs"), ...args], { cwd: root, env: ENV, encoding: "utf8" });
    return { code: r.status, out: (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, "") };
  };
  const commit = (title, files = {}) => {
    for (const [rel, text] of Object.entries(files)) write(rel, text);
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", title);
  };
  const plugin = (name, version) => ({
    [`plugins/${name}/.claude-plugin/plugin.json`]: JSON.stringify({ name, version, description: `${name} plugin` }, null, 2) + "\n",
    [`plugins/${name}/CHANGELOG.md`]: `# Changelog\n\nEntries are written by CI.\n\n## [${version}] - 2026-01-01\n\n- Initial.\n`,
    [`plugins/${name}/skills/${name}/SKILL.md`]: `---\nname: ${name}\ndescription: test\n---\nv1\n`,
  });

  mkdirSync(join(root, "tools"));
  copyFileSync(MKT, join(root, "tools", "mkt.mjs"));
  write(".claude-plugin/marketplace.json", JSON.stringify({ name: "test", owner: { name: "t" }, version: "1.0.0", plugins: [] }, null, 2) + "\n");
  write("CHANGELOG.md", "# Changelog\n\nMarketplace releases.\n\n## [1.0.0] - 2026-01-01\n\n- Initial.\n");
  write("README.md", "readme\n");
  for (const [rel, text] of Object.entries({ ...plugin("alpha", "0.1.0"), ...plugin("beta", "0.3.2") })) write(rel, text);
  git("init", "-q", "-b", "main");
  mkt("sync");
  commit("chore: initial release");
  git("tag", "marketplace-v1.0.0");
  return { root, write, json, read, git, mkt, commit, plugin };
}

const ver = (f, name) => f.json(`plugins/${name}/.claude-plugin/plugin.json`).version;
const clean = f => f.git("status", "--porcelain") === "";

test("single plugin: feat bumps that plugin minor, the marketplace minor, and writes both CHANGELOGs", t => {
  const f = fixture(t);
  f.commit("feat(alpha): add a step (#1)", { "plugins/alpha/skills/alpha/SKILL.md": "---\nname: alpha\n---\nv2\n" });
  const r = f.mkt("version", "--merged");
  assert.equal(r.code, 0, r.out);
  assert.equal(ver(f, "alpha"), "0.2.0");
  assert.equal(ver(f, "beta"), "0.3.2");
  const mkt = f.json(".claude-plugin/marketplace.json");
  assert.equal(mkt.version, "1.1.0");
  assert.equal(mkt.plugins.find(p => p.name === "alpha").version, "0.2.0");
  assert.match(f.read("plugins/alpha/CHANGELOG.md"), /## \[0\.2\.0\] - \d{4}-\d\d-\d\d\n\n- feat\(alpha\): add a step \(#1\)\n/);
  assert.doesNotMatch(f.read("plugins/beta/CHANGELOG.md"), /add a step/);
  assert.match(f.read("CHANGELOG.md"), /## \[1\.1\.0\][^\n]*\n\n- \*\*alpha\*\* 0\.2\.0 \(minor\)\n/);
  assert.equal(f.mkt("validate").code, 0);
});

test("multiple plugins: one fix touching two plugins patches both; breaking ! is major", t => {
  const f = fixture(t);
  f.commit("fix(alpha,beta): handle empty input (#2)", {
    "plugins/alpha/skills/alpha/SKILL.md": "fixed\n",
    "plugins/beta/skills/beta/SKILL.md": "fixed\n",
  });
  assert.equal(f.mkt("version", "--merged").code, 0);
  assert.equal(ver(f, "alpha"), "0.1.1");
  assert.equal(ver(f, "beta"), "0.3.3");
  assert.equal(f.json(".claude-plugin/marketplace.json").version, "1.0.1");
  assert.match(f.read("CHANGELOG.md"), /- \*\*alpha\*\* 0\.1\.1 \(patch\)\n- \*\*beta\*\* 0\.3\.3 \(patch\)/);

  f.commit("chore(release): marketplace v1.0.1 [skip ci]");
  f.commit("feat(beta)!: rename the input heading (#3)", { "plugins/beta/skills/beta/SKILL.md": "renamed\n" });
  assert.equal(f.mkt("version", "--merged").code, 0);
  assert.equal(ver(f, "beta"), "1.0.0");
  assert.equal(ver(f, "alpha"), "0.1.1");
  assert.equal(f.json(".claude-plugin/marketplace.json").version, "2.0.0");
});

test("several merges since the last release (a skipped run) are released together at the highest level", t => {
  const f = fixture(t);
  f.commit("fix(alpha): one (#4)", { "plugins/alpha/skills/alpha/SKILL.md": "one\n" });
  f.commit("feat(alpha): two (#5)", { "plugins/alpha/skills/alpha/SKILL.md": "two\n" });
  f.commit("docs: readme (#6)", { "README.md": "more\n" });
  assert.equal(f.mkt("version", "--merged").code, 0);
  assert.equal(ver(f, "alpha"), "0.2.0");
  assert.equal(ver(f, "beta"), "0.3.2");
  assert.match(f.read("plugins/alpha/CHANGELOG.md"), /## \[0\.2\.0\][^\n]*\n\n- fix\(alpha\): one \(#4\)\n- feat\(alpha\): two \(#5\)\n/);
});

test("a non-semantic title on a plugin change still ships as patch", t => {
  const f = fixture(t);
  f.commit("Update SKILL.md", { "plugins/beta/skills/beta/SKILL.md": "x\n" });
  const r = f.mkt("version", "--merged");
  assert.equal(r.code, 0);
  assert.match(r.out, /not a semantic title/);
  assert.equal(ver(f, "beta"), "0.3.3");
});

test("no-op: docs- or CI-only merges change no file", t => {
  const f = fixture(t);
  f.commit("docs: explain releases (#7)", { "README.md": "new readme\n", ".github/workflows/x.yml": "name: x\n" });
  const r = f.mkt("version", "--merged");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /nothing to release/);
  assert.ok(clean(f), f.git("status", "--porcelain"));
});

test("no-op: a plugin's CHANGELOG-only edit is not a release", t => {
  const f = fixture(t);
  f.commit("docs(alpha): typo in changelog", { "plugins/alpha/CHANGELOG.md": f.read("plugins/alpha/CHANGELOG.md") + "\ntypo\n" });
  f.mkt("version", "--merged");
  assert.ok(clean(f));
});

test("--dry-run prints the plan and writes nothing", t => {
  const f = fixture(t);
  f.commit("feat(alpha): x", { "plugins/alpha/skills/alpha/SKILL.md": "x\n" });
  const r = f.mkt("version", "--merged", "--dry-run");
  assert.equal(r.code, 0);
  assert.match(r.out, /alpha\s+0\.1\.0 → 0\.2\.0/);
  assert.ok(clean(f));
});

test("loop prevention: on a release commit, and on a rerun after one, nothing is bumped again", t => {
  const f = fixture(t);
  f.commit("feat(alpha): x (#8)", { "plugins/alpha/skills/alpha/SKILL.md": "x\n" });
  assert.equal(f.mkt("version", "--merged").code, 0);
  f.commit("chore(release): marketplace v1.1.0 [skip ci]");
  // the run triggered by the release push itself (or a re-run of the merge's job)
  const r = f.mkt("version", "--merged");
  assert.equal(r.code, 0);
  assert.match(r.out, /nothing to release/);
  assert.ok(clean(f));
  assert.equal(ver(f, "alpha"), "0.2.0");
  // a later merge is measured from the release commit, not from the old tag
  f.commit("fix(beta): y (#9)", { "plugins/beta/skills/beta/SKILL.md": "y\n" });
  assert.equal(f.mkt("version", "--merged").code, 0);
  assert.equal(ver(f, "alpha"), "0.2.0");
  assert.equal(ver(f, "beta"), "0.3.3");
  assert.equal(f.json(".claude-plugin/marketplace.json").version, "1.1.1");
});

test("a new plugin keeps its own version and is listed as new", t => {
  const f = fixture(t);
  f.commit("feat(gamma): add gamma (#10)", f.plugin("gamma", "0.1.0"));
  f.mkt("sync");
  f.commit("chore: sync");
  assert.equal(f.mkt("version", "--merged").code, 0);
  assert.equal(ver(f, "gamma"), "0.1.0");
  assert.equal(f.json(".claude-plugin/marketplace.json").version, "1.1.0");
  assert.match(f.read("CHANGELOG.md"), /- \*\*gamma\*\* 0\.1\.0 \(new\)/);
});

test("without a release anchor it refuses instead of re-releasing history", t => {
  const f = fixture(t);
  f.git("tag", "-d", "marketplace-v1.0.0");
  const r = f.mkt("version", "--merged");
  assert.equal(r.code, 1);
  assert.match(r.out, /no release anchor/);
});

test("plain `mkt version` (the old PR flow) explains that CI owns versions", t => {
  const f = fixture(t);
  const r = f.mkt("version", "--title", "fix(alpha): x");
  assert.equal(r.code, 1);
  assert.match(r.out, /PRs no longer set versions/);
});

test("--check-unbumped: passes for content changes and new plugins, fails on manual bumps", t => {
  const f = fixture(t);
  f.git("switch", "-q", "-c", "pr");
  f.commit("feat(alpha): x", { "plugins/alpha/skills/alpha/SKILL.md": "x\n", ...f.plugin("gamma", "0.5.0") });
  f.mkt("sync");
  f.commit("chore: sync");
  let r = f.mkt("version", "--check-unbumped", "--base", "main");
  assert.equal(r.code, 0, r.out);

  f.mkt("version", "--merged"); // what an old-flow contributor would have committed
  f.commit("chore(alpha): version");
  r = f.mkt("version", "--check-unbumped", "--base", "main");
  assert.equal(r.code, 1);
  assert.match(r.out, /alpha: plugin\.json version 0\.1\.0 → 0\.2\.0/);
  assert.match(r.out, /marketplace\.json: version 1\.0\.0 → 1\.1\.0/);
  assert.match(r.out, /CHANGELOG\.md adds "## \[1\.1\.0\]"/);
});
