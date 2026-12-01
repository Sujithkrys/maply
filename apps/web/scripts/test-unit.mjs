/**
 * Unit tests for small pure helpers (no test framework: node:test + TypeScript's own transpiler,
 * both already here). Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

async function load(rel) {
  const src = readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const dir = mkdtempSync(join(tmpdir(), "maply-unit-"));
  const file = join(dir, "mod.mjs");
  writeFileSync(file, js);
  return import(pathToFileURL(file).href);
}

const { safeNext } = await load("components/auth/validate.ts");
const O = "https://maply.example";
const ok = (input, want) => assert.equal(safeNext(input, "/app", O), want, `safeNext(${JSON.stringify(input)})`);
const bad = (input) => assert.equal(safeNext(input, "/app", O), "/app", `safeNext(${JSON.stringify(input)}) must fall back`);

test("safeNext keeps same-origin paths, query and hash", () => {
  ok("/app", "/app");
  ok("/app/links", "/app/links");
  ok("/app?welcome=1", "/app?welcome=1");
  ok("/signin?reset=1#x", "/signin?reset=1#x");
  ok("/app/units/sunrise-meadows~42", "/app/units/sunrise-meadows~42");
});

test("safeNext refuses off-site and malformed redirects", () => {
  bad(null);
  bad("");
  bad("app");
  bad("//evil.com");
  bad("//evil.com/app");
  bad("/\\evil.com");
  bad("/\\/evil.com");
  bad("/\t/evil.com/");
  bad("/\n/evil.com/");
  bad("/\r/evil.com/");
  bad("/\u0000/evil.com");
  bad("/%09/evil.com".replace("%09", decodeURIComponent("%09")));
  bad(decodeURIComponent("/%0A/example.com/"));
  bad(decodeURIComponent("/%0D/example.com/"));
  bad("https://evil.com");
  bad("https://maply.example.evil.com/app");
  bad("javascript:alert(1)");
  bad("/.//evil.com");
  bad("/..//evil.com");
});
