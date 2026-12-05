import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { TOOLS_MANIFEST } = require('../dist-electron/shared/tools/manifest.js');

const resultsPath = path.resolve('test-results/tools.json');
const passedSet = fs.existsSync(resultsPath)
  ? new Set(JSON.parse(fs.readFileSync(resultsPath, 'utf8')).passedIds || [])
  : new Set();

const testedTools = TOOLS_MANIFEST.filter((t) => passedSet.has(t.id));

const byCategory = {};
for (const tool of testedTools) {
  if (!byCategory[tool.category]) {
    byCategory[tool.category] = [];
  }
  byCategory[tool.category].push({
    id: tool.id,
    label: tool.label,
    inputs: tool.inputs,
    output: tool.output,
    engine: tool.engine,
  });
}

const summary = {
  totalTestedTools: testedTools.length,
  categories: Object.entries(byCategory).map(([category, tools]) => ({
    category,
    count: tools.length,
    inputs: [...new Set(tools.flatMap((t) => t.inputs))].map((s) => s.toUpperCase()),
    outputs: [...new Set(tools.map((t) => t.output))].map((s) => s.toUpperCase()),
    tools,
  })),
};

const outJson = path.resolve('website/src/generated/tools.json');
fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, JSON.stringify(summary, null, 2));

const mdLines = [
  '# Forma — Verified Offline Tools',
  '',
  `Total verified tools: **${testedTools.length}**`,
  '',
  '| Category | Count | Inputs | Outputs |',
  '|---|---:|---|---|',
  ...summary.categories.map(
    (c) => `| ${c.category} | ${c.count} | ${c.inputs.join(', ')} | ${c.outputs.join(', ')} |`
  ),
  '',
];

const outMd = path.resolve('docs/TOOLS.md');
fs.mkdirSync(path.dirname(outMd), { recursive: true });
fs.writeFileSync(outMd, mdLines.join('\n'));

console.log(`Generated ${outJson} and ${outMd} (${testedTools.length} tested tools).`);
