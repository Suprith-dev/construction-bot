require('dotenv').config();

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const yargs = require('yargs');
const { writeToStream } = require('fast-csv');
const { analyzeImageBuffer } = require('../src/services/geminiService');
const { computeProgress } = require('../src/services/progressService');
const { VALID_STAGES } = require('../config/constants');

const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

// ── CLI args ──────────────────────────────────────────────
const argv = yargs
  .option('folder', {
    alias: 'f',
    describe: 'Path to folder of construction images',
    type: 'string',
    demandOption: true,
  })
  .option('output', {
    alias: 'o',
    describe: 'Output CSV file path',
    type: 'string',
    default: 'labels.csv',
  })
  .option('correct', {
    alias: 'c',
    describe: 'Enable manual correction after processing',
    type: 'boolean',
    default: false,
  })
  .help()
  .argv;

/**
 * Prompt user for input via readline.
 */
function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

/**
 * Main labeling pipeline.
 */
async function main() {
  const folderPath = path.resolve(argv.folder);
  const outputPath = path.resolve(argv.output);

  if (!fs.existsSync(folderPath)) {
    console.error(`❌ Folder not found: ${folderPath}`);
    process.exit(1);
  }

  // Discover image files
  const files = fs.readdirSync(folderPath).filter((f) => {
    const ext = path.extname(f).toLowerCase();
    return SUPPORTED_EXTENSIONS.includes(ext);
  });

  if (files.length === 0) {
    console.error('❌ No supported images found in folder.');
    process.exit(1);
  }

  console.log(`\n📁 Found ${files.length} images in ${folderPath}\n`);

  const results = [];

  // Process each image
  for (let i = 0; i < files.length; i++) {
    const filename = files[i];
    const filePath = path.join(folderPath, filename);
    const ext = path.extname(filename).toLowerCase();
    const mimeType = MIME_MAP[ext] || 'image/jpeg';

    console.log(`[${i + 1}/${files.length}] Processing: ${filename}`);

    try {
      const buffer = fs.readFileSync(filePath);
      const analysis = await analyzeImageBuffer(buffer, mimeType);
      const report = computeProgress(analysis);

      results.push({
        image_name: filename,
        stage: report.stage,
        progress: report.progress,
      });

      console.log(`   ✅ Stage: ${report.stage} | Progress: ${report.progress}%\n`);
    } catch (err) {
      console.log(`   ⚠️  Failed: ${err.message}\n`);
      results.push({
        image_name: filename,
        stage: 'ERROR',
        progress: 0,
      });
    }

    // Rate limiting — avoid Gemini quota issues
    if (i < files.length - 1) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // ── Manual correction ──────────────────────────────────
  if (argv.correct) {
    console.log('\n📝 Manual Correction Mode');
    console.log('─'.repeat(50));

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    for (let i = 0; i < results.length; i++) {
      const row = results[i];
      console.log(`\n[${i + 1}] ${row.image_name}`);
      console.log(`    Current: Stage=${row.stage}, Progress=${row.progress}%`);

      const fix = await ask(rl, '    Correct? (Enter=keep, or "Stage Progress"): ');

      if (fix.trim()) {
        const parts = fix.trim().split(/\s+/);
        if (parts[0] && VALID_STAGES.includes(parts[0])) {
          row.stage = parts[0];
        }
        if (parts[1] && !isNaN(parseInt(parts[1], 10))) {
          row.progress = parseInt(parts[1], 10);
        }
        console.log(`    ✏️  Updated: Stage=${row.stage}, Progress=${row.progress}%`);
      }
    }

    rl.close();
  }

  // ── Write CSV ──────────────────────────────────────────
  const ws = fs.createWriteStream(outputPath);
  writeToStream(ws, results, { headers: true })
    .on('finish', () => {
      console.log(`\n✅ CSV saved to: ${outputPath}`);
      console.log(`   Total images: ${results.length}`);
      console.log(`   Errors: ${results.filter((r) => r.stage === 'ERROR').length}`);
    });
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
