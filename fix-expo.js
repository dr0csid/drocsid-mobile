const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'node_modules', '@expo', 'cli', 'build', 'src', 'start', 'server', 'metro', 'externals.js');

try {
  if (fs.existsSync(targetPath)) {
    let content = fs.readFileSync(targetPath, 'utf8');
    
    // On ignore les modules qui commencent par "node:" (comme node:sea) qui posent problème sur Windows
    if (!content.includes("!x.startsWith('node:')")) {
      content = content.replace(/\.test\(x\) &&/g, ".test(x) && !x.startsWith('node:') &&");
      fs.writeFileSync(targetPath, content, 'utf8');
      console.log('✅ Fichier externals.js de @expo/cli patché (correction de node:sea) avec succès.');
    } else {
      console.log('ℹ️ Le fichier externals.js est déjà patché.');
    }
  } else {
    console.warn(`Le fichier ${targetPath} n'existe pas.`);
  }
} catch (err) {
  console.error('Erreur lors du patch de expo/cli:', err);
}
