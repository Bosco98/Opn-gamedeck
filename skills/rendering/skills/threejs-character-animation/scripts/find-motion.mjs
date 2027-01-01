import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const index = new URL('../references/human-motion.json', import.meta.url);
const directory = JSON.parse(readFileSync(index, 'utf8'));
const normalize = value => value.toLowerCase().replace(/[ _-]/g, '');
const usage = 'npx threejs-skills --find-motion [--free] [--custom] [clip ...]';

function matches(clip, words) {
  if (normalize(clip) === words.join('')) return true;
  // Words match in order, so "turn" or "turn left" can match TurnLeft90 or Turn_Left_90.
  const clipWords = (clip.match(/[A-Z]?[a-z]+|[A-Z]|[0-9]+/g) ?? []).map(word => word.toLowerCase());
  return clipWords.some((_, start) => words.every((word, offset) => clipWords[start + offset] === word));
}

try {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: { free: { type: 'boolean' }, custom: { type: 'boolean' } },
    allowPositionals: true,
  });
  const terms = positionals.map(term => term.toLowerCase().split(/[ _-]+/).filter(Boolean));
  if (terms.some(term => !term.length)) throw new Error('Specify a clip name or an action.');
  const entries = directory.entries.filter(entry =>
    (!values.free || entry.priceUsd === '0.00') &&
    (!values.custom || entry.kind === 'custom') &&
    terms.every(term => entry.clips.some(clip => matches(clip, term)))
  );
  console.log(JSON.stringify({ ...directory, entries }, null, 2));
} catch (error) {
  console.error(error.message);
  console.error(usage);
  process.exitCode = 2;
}
