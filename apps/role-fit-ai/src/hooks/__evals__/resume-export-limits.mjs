import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DOC_STYLE_DEFAULTS } from "@typeset/engine/lib/documentStyle.ts";
import { buildStarterResume } from "@typeset/engine/sampleResume.ts";
import { parseResumeFile } from "@typeset/engine/lib/resumeFile.ts";
import { getPreparationReadiness } from "../../lib/preparationReadiness.ts";

const bundle = await build({
  stdin: {
    resolveDir: fileURLToPath(new URL("../", import.meta.url)),
    contents: 'export { useResumeExport } from "./useResumeExport.ts"; export { useAutosaveDraft } from "./useAutosaveDraft.ts";'
  },
  define: { "import.meta.env.BASE_URL": '"/"' },
  bundle: true, platform: "node", format: "cjs", write: false, external: ["react"]
});
const mod = { exports: {} };
new Function("module", "exports", "require", bundle.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
const { useResumeExport, useAutosaveDraft } = mod.exports;

const data = buildStarterResume();
let edited = data;
let result;
let recovery;
let status;
function Probe() {
  result = useResumeExport({
    editedResume: edited, docStyle: DOC_STYLE_DEFAULTS, currentResumeText: "", documentTitle: "Example",
    setExportStatus: (message) => { status = message; }
  });
  recovery = useAutosaveDraft({
    resumeSource: result.applicationSourceText,
    saveBlocked: Boolean(result.resumeSaveProblem),
    dirty: true,
    jobLabel: "",
    resumeOrigin: "authored"
  });
  return null;
}
for (const length of [10000, 10001, 9999]) {
  data.sections[0].heading = "x".repeat(length);
  renderToStaticMarkup(createElement(Probe));
  const readiness = {
    jobPrepared: true, includeResume: true, resumeReady: true, resumeSaveProblem: result.resumeSaveProblem,
    includeCoverLetter: false, coverLetterReady: false, isPreparing: false
  };
  const artifact = await result.getResumeArtifacts();
  if (length > 10000) {
    assert.match(result.resumeSaveProblem, /heading/);
    assert.equal(artifact, null);
    assert.equal(recovery, "error");
    result.handleDownloadResume();
    assert.equal(status, result.resumeSaveProblem);
    assert.equal(getPreparationReadiness(readiness).canApply, false);
    assert.equal(getPreparationReadiness({ ...readiness, includeResume: false }).canApply, true);
    const unready = getPreparationReadiness({ ...readiness, resumeReady: false });
    assert.equal(unready.primaryBlocker, "Choose a ready resume or turn off Include.");
    assert.equal(unready.checks.resume.detail, "Choose or create a resume.");
  } else {
    assert.equal(result.resumeSaveProblem, "");
    assert.equal(getPreparationReadiness(readiness).canApply, true);
    assert.equal(recovery, "pending");
    assert.equal(parseResumeFile(artifact.sourceText).data.sections[0].heading.length, length);
  }
}
edited = null;
renderToStaticMarkup(createElement(Probe));
assert.equal(result.resumeSaveProblem, "");
assert.equal(recovery, "idle", "an absent document is not a serialization error");
console.log("Resume export and recovery limits passed");
