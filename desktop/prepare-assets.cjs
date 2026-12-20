const fs = require('fs');
const path = require('path');

const rootDist = path.resolve(__dirname, '..', 'dist');
const targetDist = path.resolve(__dirname, 'dist');
const rootIcon = path.resolve(__dirname, '..', 'public', 'icon.ico');
const targetAssets = path.resolve(__dirname, 'assets');

if (!fs.existsSync(rootDist)) {
  console.error('Error: ../dist not found. Run "npm run build" in project root first.');
  process.exit(1);
}

fs.rmSync(targetDist, { recursive: true, force: true });
fs.cpSync(rootDist, targetDist, { recursive: true });

fs.mkdirSync(targetAssets, { recursive: true });
if (fs.existsSync(rootIcon)) {
  fs.copyFileSync(rootIcon, path.join(targetAssets, 'icon.ico'));
}

console.log('Desktop dist and icon copied successfully.');
