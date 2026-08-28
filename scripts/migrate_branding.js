import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const replacements = [
  { from: /Base Sport Fantasy/g, to: 'NexPlay' },
  { from: /base sport fantasy/g, to: 'NexPlay' },
  { from: /BASE SPORT FANTASY/g, to: 'NEXPLAY' },
  { from: /BaseRivals/g, to: 'NexPlay' },
  { from: /baserivals/g, to: 'nexplay' },
  { from: /BASERIVALS/g, to: 'NEXPLAY' },
  { from: /Base Rivals/g, to: 'NexPlay' },
  { from: /com\.baserivals\.app/g, to: 'com.nexplay.app' },
];

function processDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (
      entry.name === 'node_modules' ||
      entry.name === '.git' ||
      entry.name === '.next' ||
      entry.name === 'dist' ||
      entry.name === 'build' ||
      entry.name === '.gemini' ||
      entry.name === 'backups' ||
      entry.name.endsWith('.png') ||
      entry.name.endsWith('.jpg') ||
      entry.name.endsWith('.jpeg') ||
      entry.name.endsWith('.webp') ||
      entry.name.endsWith('.ico') ||
      entry.name.endsWith('.mp3') ||
      entry.name.endsWith('.wav') ||
      entry.name.endsWith('.jar')
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      processDirectory(fullPath);
    } else if (entry.isFile()) {
      try {
        let content = fs.readFileSync(fullPath, 'utf8');
        let modified = false;

        for (const { from, to } of replacements) {
          if (from.test(content)) {
            content = content.replace(from, to);
            modified = true;
          }
        }

        if (modified) {
          fs.writeFileSync(fullPath, content, 'utf8');
          console.log(`Updated branding in: ${path.relative(rootDir, fullPath)}`);
        }
      } catch (err) {
        // Skip binary or unreadable files
      }
    }
  }
}

console.log('Migrating branding to NexPlay...');
processDirectory(path.join(rootDir, 'src'));
processDirectory(path.join(rootDir, 'public'));
processDirectory(path.join(rootDir, 'backend'));
processDirectory(path.join(rootDir, 'android'));

// Update root files
const rootFiles = ['capacitor.config.json', 'package.json'];
for (const file of rootFiles) {
  const filePath = path.join(rootDir, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    for (const { from, to } of replacements) {
      content = content.replace(from, to);
    }
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated branding in: ${file}`);
  }
}

console.log('Branding migration complete!');
