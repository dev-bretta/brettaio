import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
const input = '.generated/commercial/';
const output = 'dist/brettaio/server/commercial/';
mkdirSync(output, { recursive: true });
const { pairs } = JSON.parse(readFileSync(input + 'manifest.json'));
for (const name of ['manifest.json', ...pairs.map(id => id + '.json.gz')]) {
  copyFileSync(input + name, output + name);
}
console.log('Packaged', pairs.length, 'compressed server files');
