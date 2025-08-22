const fs = require('fs');
const path = require('path');

console.log('=== DEPLOYMENT DEBUG ===');
console.log('Current directory:', process.cwd());
console.log('__dirname:', __dirname);

// Check if custom-questions.txt exists
const questionsPath = path.join(__dirname, 'custom-questions.txt');
console.log('Looking for file at:', questionsPath);
console.log('File exists:', fs.existsSync(questionsPath));

if (fs.existsSync(questionsPath)) {
  try {
    const stats = fs.statSync(questionsPath);
    console.log('File size:', stats.size, 'bytes');
    console.log('File permissions:', stats.mode.toString(8));
    
    // Try to read first few lines
    const content = fs.readFileSync(questionsPath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim() && !line.startsWith('#'));
    console.log('Number of questions found:', lines.length);
    console.log('First question:', lines[0]);
  } catch (error) {
    console.error('Error reading file:', error.message);
  }
} else {
  console.log('File not found!');
  
  // List files in current directory
  console.log('Files in current directory:');
  try {
    const files = fs.readdirSync(__dirname);
    files.forEach(file => {
      const filePath = path.join(__dirname, file);
      const stats = fs.statSync(filePath);
      console.log(`- ${file} (${stats.isDirectory() ? 'dir' : 'file'})`);
    });
  } catch (error) {
    console.error('Error listing directory:', error.message);
  }
}

console.log('=== END DEBUG ===');
