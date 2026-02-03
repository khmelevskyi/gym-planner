#!/usr/bin/env node
/**
 * Icon Generation Script
 * 
 * Generates all required PWA icons from the source SVG.
 * 
 * Prerequisites:
 *   npm install -g sharp-cli
 *   # OR
 *   npx sharp-cli ...
 * 
 * Alternative: Use an online tool like https://realfavicongenerator.net
 * or https://maskable.app/editor for maskable icons.
 * 
 * Usage:
 *   node scripts/generate-icons.js
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');
const iconsDir = join(publicDir, 'icons');
const sourceSvg = join(iconsDir, 'icon.svg');

// Icon sizes needed for PWA
const sizes = [16, 32, 72, 96, 128, 144, 152, 192, 384, 512];

// Ensure icons directory exists
if (!existsSync(iconsDir)) {
  mkdirSync(iconsDir, { recursive: true });
}

console.log('🎨 Generating PWA icons from:', sourceSvg);
console.log('');

// Check if sharp-cli is available
try {
  execSync('npx sharp-cli --version', { stdio: 'ignore' });
} catch {
  console.log('⚠️  sharp-cli not found. Install it with:');
  console.log('   npm install -D sharp-cli');
  console.log('');
  console.log('Or use an online tool:');
  console.log('   https://realfavicongenerator.net');
  console.log('   https://maskable.app/editor');
  process.exit(1);
}

// Generate each size
for (const size of sizes) {
  const output = join(iconsDir, `icon-${size}.png`);
  console.log(`  📦 Generating ${size}x${size}...`);
  
  try {
    execSync(
      `npx sharp-cli -i "${sourceSvg}" -o "${output}" resize ${size} ${size}`,
      { stdio: 'ignore' }
    );
  } catch (error) {
    console.log(`  ❌ Failed to generate ${size}x${size}`);
  }
}

// Generate maskable icon (with padding for safe zone)
console.log('  📦 Generating maskable icon...');
const maskableOutput = join(iconsDir, 'icon-512-maskable.png');
try {
  // Maskable icons need ~10% padding on each side (safe zone)
  execSync(
    `npx sharp-cli -i "${sourceSvg}" -o "${maskableOutput}" resize 410 410 --background "#0a0a0f" extend 51 51 51 51`,
    { stdio: 'ignore' }
  );
} catch {
  console.log('  ❌ Failed to generate maskable icon');
}

// Generate apple-touch-icon
console.log('  📦 Generating apple-touch-icon...');
const appleIcon = join(publicDir, 'apple-touch-icon.png');
try {
  execSync(
    `npx sharp-cli -i "${sourceSvg}" -o "${appleIcon}" resize 180 180`,
    { stdio: 'ignore' }
  );
} catch {
  console.log('  ❌ Failed to generate apple-touch-icon');
}

// Generate favicon.ico (multi-size)
console.log('  📦 Generating favicon.ico...');
try {
  // ICO files are typically generated differently, suggest using online tool
  console.log('  ℹ️  For favicon.ico, use: https://realfavicongenerator.net');
} catch {}

console.log('');
console.log('✅ Icon generation complete!');
console.log('');
console.log('Note: For best results, also consider:');
console.log('  - https://maskable.app/editor for maskable icon preview');
console.log('  - https://realfavicongenerator.net for complete favicon package');

