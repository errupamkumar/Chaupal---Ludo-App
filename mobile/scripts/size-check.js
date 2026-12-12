#!/usr/bin/env node
/**
 * NFR-Size budget check (BRD: base download ≤ 30 MB). Estimates what a phone downloads from Google
 * Play for the release AAB: the base module's files for one CPU type, each compressed as Play
 * delivers it (Play's own compression is usually a little better, so this errs on the safe side).
 *
 *   node scripts/size-check.js [path/to/app-release.aab] [--budget-mb=30]
 *
 * Exits 1 when the arm64-v8a or armeabi-v7a download is over budget. No dependencies.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DEFAULT_AAB = path.join(
  __dirname,
  '..',
  'android',
  'app',
  'build',
  'outputs',
  'bundle',
  'release',
  'app-release.aab',
);
const ABIS = ['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64'];
const CHECKED = ['arm64-v8a', 'armeabi-v7a'];

/** Reads a zip's central directory: name, method, sizes and where each entry's data starts. */
function readZip(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error('not a zip file (no end of central directory)');
  }
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  if (count === 0xffff || offset === 0xffffffff) {
    throw new Error('zip64 bundles are not supported by this check');
  }
  const entries = [];
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error(`bad central directory entry ${n}`);
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    const dataStart =
      local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    entries.push({ name, method, compressed, size, dataStart });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** Bytes this entry costs in a download: stored entries are compressed as Play would. */
function downloadBytes(buffer, entry) {
  if (entry.method !== 0 || entry.size === 0) {
    return entry.compressed;
  }
  const data = buffer.subarray(entry.dataStart, entry.dataStart + entry.size);
  return Math.min(entry.size, zlib.deflateRawSync(data, { level: 9 }).length);
}

function estimate(buffer, entries, abi) {
  let total = 0;
  for (const entry of entries) {
    if (!entry.name.startsWith('base/') || entry.name.endsWith('/')) {
      continue; // other modules, bundle metadata and signatures are not downloaded
    }
    const lib = /^base\/lib\/([^/]+)\//.exec(entry.name);
    if (lib && lib[1] !== abi) {
      continue;
    }
    total += downloadBytes(buffer, entry);
  }
  return total;
}

/** CLI output (stdout/stderr): this is a command-line tool, not app code. */
const say = line => process.stdout.write(`${line}\n`);
const complain = line => process.stderr.write(`${line}\n`);

function main() {
  const args = process.argv.slice(2);
  const budgetArg = args.find(a => a.startsWith('--budget-mb='));
  const budgetMb = budgetArg ? Number(budgetArg.split('=')[1]) : 30;
  const file = args.find(a => !a.startsWith('--')) || DEFAULT_AAB;
  if (!fs.existsSync(file)) {
    complain(`No bundle at ${file}. Build it first: cd android && ./gradlew bundleRelease`);
    process.exit(2);
  }
  const buffer = fs.readFileSync(file);
  const entries = readZip(buffer);
  const mb = bytes => (bytes / 1024 / 1024).toFixed(1);
  say(`${path.basename(file)}: ${mb(buffer.length)} MB bundle, budget ${budgetMb} MB`);
  let over = false;
  for (const abi of ABIS) {
    const bytes = estimate(buffer, entries, abi);
    const checked = CHECKED.includes(abi);
    const fits = bytes <= budgetMb * 1024 * 1024;
    over = over || (checked && !fits);
    const verdict = !checked ? '(not checked: emulators)' : fits ? 'OK' : 'OVER BUDGET';
    say(`  ${abi.padEnd(12)} ~${mb(bytes)} MB download  ${verdict}`);
  }
  process.exit(over ? 1 : 0);
}

main();
