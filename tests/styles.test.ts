import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Every page loads all three style files, so a name used in two of them restyles pages it was never meant for. That once squashed every
// painting on the home page. These are the names shared on purpose.
const SHARED = ['acts', 'meet', 'app', 'back', 'bar', 'bg', 'big', 'cam', 'card', 'chips', 'coin', 'cut', 'duelist', 'eyes', 'face', 'hidden', 'lit', 'look', 'mask', 'mine', 'neon', 'no', 'nums', 'painted', 'person', 'rec', 'scene', 'side', 'town', 'words'];
const names = (file: string) => new Set(readFileSync(new URL(`../app/${file}.css`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}').match(/\.[a-z][\w-]*/gi)?.map(n => n.slice(1)));

test('no style name is used by both the home page and the other pages', () => {
  const home = new Set([...names('globals'), ...names('sections')]);
  assert.deepEqual([...names('app')].filter(n => home.has(n) && !SHARED.includes(n)), []);
});
