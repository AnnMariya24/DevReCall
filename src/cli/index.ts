#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { scanProject } from './detectors.ts';

type Link = { schemaVersion: 1; projectId: string; projectName: string; linkedAt: string };

const root = process.cwd();
const linkDir = path.join(root, '.devrecall');
const linkPath = path.join(linkDir, 'project.json');

function readLink(): Link | undefined {
  try {
    const parsed = JSON.parse(fs.readFileSync(linkPath, 'utf8')) as Link;
    if (parsed.schemaVersion === 1 && parsed.projectId && parsed.projectName) return parsed;
  } catch {
    return undefined;
  }
  return undefined;
}

function printScan() {
  const result = scanProject(root);
  console.log(`\nDevRecall project scan\n${'─'.repeat(24)}`);
  console.log(`Project:    ${result.projectName}`);
  console.log(`Framework:  ${result.framework}`);
  console.log(`Platforms:  ${result.platforms.length ? result.platforms.join(', ') : 'Unknown'}`);
  console.log('\nDetected facts:');
  if (result.facts.length) {
    for (const fact of result.facts) console.log(`  ${fact.key}: ${fact.value}  [${fact.source}]`);
  } else {
    console.log('  None');
  }
  for (const warning of result.warnings) console.log(`\nNote: ${warning}`);
  return result;
}

async function init() {
  if (readLink()) {
    console.log('This folder is already linked to DevRecall. Use `dev scan` to inspect it.');
    return;
  }
  const scan = printScan();
  const rl = createInterface({ input, output });
  try {
    const answer = (await rl.question('\nCreate a local DevRecall project link with these detected details? [y/N] ')).trim().toLowerCase();
    if (answer !== 'y' && answer !== 'yes') {
      console.log('No files were changed.');
      return;
    }
  } finally {
    rl.close();
  }

  fs.mkdirSync(linkDir, { recursive: true });
  const link: Link = {
    schemaVersion: 1,
    projectId: `local-${crypto.randomUUID()}`,
    projectName: scan.projectName,
    linkedAt: new Date().toISOString(),
  };
  fs.writeFileSync(linkPath, `${JSON.stringify(link, null, 2)}\n`, { flag: 'wx' });
  console.log(`\nInitialized ${scan.projectName} in DevRecall local mode.`);
  console.log('No source code or detected configuration was uploaded. The local link is in .devrecall/project.json.');
  console.log('Next: run `dev add` to save an explicitly entered fact, or `dev scan` to inspect this project again.');
}

async function add() {
  const link = readLink();
  if (!link) {
    console.error('This folder is not initialized. Run `dev init` first.');
    process.exitCode = 1;
    return;
  }
  const rl = createInterface({ input, output });
  try {
    const key = (await rl.question('Fact name: ')).trim();
    const answer = (await rl.question('Fact value (secret values are not allowed): ')).trim();
    if (!key || !answer) {
      console.log('Both fields are required. No files were changed.');
      return;
    }
    if (/(password|secret|private.?key|credential|token|api.?key|signing)/i.test(key)) {
      console.error('That field name may refer to a secret. Save a non-sensitive reference or instruction instead.');
      process.exitCode = 1;
      return;
    }
    const dataPath = path.join(linkDir, 'facts.json');
    let facts: Array<{ key: string; value: string; source: string; updatedAt: string }> = [];
    try {
      facts = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      if (!Array.isArray(facts)) throw new Error('invalid shape');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('Existing local facts could not be read safely. No files were changed.');
        process.exitCode = 1;
        return;
      }
    }
    const fact = { key, value: answer, source: 'terminal', updatedAt: new Date().toISOString() };
    const index = facts.findIndex((item) => item.key.toLowerCase() === key.toLowerCase());
    if (index >= 0) {
      const confirm = (await rl.question(`Replace saved value for ${facts[index].key}? [y/N] `)).trim().toLowerCase();
      if (confirm !== 'y' && confirm !== 'yes') {
        console.log('No files were changed.');
        return;
      }
      facts[index] = fact;
    } else {
      facts.push(fact);
    }
    fs.writeFileSync(dataPath, `${JSON.stringify(facts, null, 2)}\n`);
    console.log(`Saved “${key}” locally for ${link.projectName}.`);
  } finally {
    rl.close();
  }
}

async function main() {
  const [command] = process.argv.slice(2);
  switch (command) {
    case 'init':
      await init();
      break;
    case 'scan':
      printScan();
      break;
    case 'add':
      await add();
      break;
    case 'status': {
      const link = readLink();
      if (!link) console.log('This folder is not linked to DevRecall. Run `dev init`.');
      else console.log(`Project: ${link.projectName}\nMode: local\nLinked: ${link.linkedAt}\nSource code uploaded: no`);
      break;
    }
    case '--help':
    case '-h':
    case undefined:
      console.log('DevRecall local project CLI\n\nCommands:\n  dev init    Inspect and link this folder locally\n  dev scan    Preview supported metadata found in this folder\n  dev add     Save a non-secret fact interactively\n  dev status  Show the local project link\n\nRemote publishing and Git operations are not available in this prototype.');
      break;
    default:
      console.error(`Unknown command: ${command}\nRun dev --help for usage.`);
      process.exitCode = 1;
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'DevRecall command failed.');
  process.exitCode = 1;
});
