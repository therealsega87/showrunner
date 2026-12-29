// Builds the module and copies it into a Foundry modules folder.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const modules = process.env.FOUNDRY_MODULES
  ? resolve(process.env.FOUNDRY_MODULES)
  : resolve(root, '../FoundryVTT-WindowsPortable-14.371/Data/modules');

if (!existsSync(modules)) {
  console.error(`Modules folder not found: ${modules}\nSet FOUNDRY_MODULES to your Foundry Data/modules folder.`);
  process.exit(1);
}

const build = spawnSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc')], { cwd: root, stdio: 'inherit' });
if (build.status !== 0) {
  console.error('Build failed, nothing was copied.');
  process.exit(1);
}

const target = join(modules, 'showrunner');
mkdirSync(target, { recursive: true });
for (const entry of ['dist', 'templates', 'styles', 'lang', 'module.json', 'LICENSE', 'README.md', 'CHANGELOG.md']) {
  cpSync(join(root, entry), join(target, entry), { recursive: true });
}
console.log(`Copied to ${target}`);
