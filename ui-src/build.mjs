import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sdkPath = path.join(
  __dirname,
  'node_modules',
  '@modelcontextprotocol',
  'ext-apps',
  'dist',
  'src',
  'app-with-deps.js',
);
const templatePath = path.join(__dirname, 'template.html');
const outPath = path.join(__dirname, '..', 'ui', 'card.html');

const sdkCode = fs.readFileSync(sdkPath, 'utf8');
const exportMatch = sdkCode.match(/export\s*\{([^}]+)\}\s*;?\s*$/);
if (!exportMatch) {
  throw new Error('Could not locate trailing export block in app-with-deps.js');
}
const sdkBody = sdkCode.slice(0, exportMatch.index);

const wanted = new Map();
for (const pair of exportMatch[1].split(',').map(s => s.trim()).filter(Boolean)) {
  const m = pair.match(/^(\S+)\s+as\s+(\S+)$/);
  if (m) wanted.set(m[2], m[1]);
  else wanted.set(pair, pair);
}

const needed = ['App', 'applyDocumentTheme', 'applyHostStyleVariables'];
for (const name of needed) {
  if (!wanted.has(name)) {
    throw new Error(`Missing exported symbol ${name} in app-with-deps.js`);
  }
}

const aliasDecls = needed.map(name => `const ${name} = ${wanted.get(name)};`).join('\n');
const inlinedSdk = `${sdkBody}\n${aliasDecls}\n`;
const template = fs.readFileSync(templatePath, 'utf8');
if (!template.includes('/* __MCP_EXT_APPS_SDK__ */')) {
  throw new Error('Placeholder /* __MCP_EXT_APPS_SDK__ */ missing in template.html');
}
const finalHtml = template.replace('/* __MCP_EXT_APPS_SDK__ */', () => inlinedSdk);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, finalHtml, 'utf8');
console.log(`Built ${outPath} (${Buffer.byteLength(finalHtml, 'utf8')} bytes)`);
