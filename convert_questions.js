const fs = require('fs');

// Read the questions file
const questionsText = fs.readFileSync('temp_questions.txt', 'utf8');
const lines = questionsText.split('\n').filter(line => line.trim());

// Convert to JavaScript format
const newQuestions = lines.map(line => {
  const parts = line.split('|');
  if (parts.length === 6) {
    const [question, optionA, optionB, optionC, optionD, correct] = parts;
    return `  {
    question: "${question.trim()}",
    options: ["${optionA.trim()}", "${optionB.trim()}", "${optionC.trim()}", "${optionD.trim()}"],
    correct: "${correct.trim()}"
  }`;
  }
  return null;
}).filter(q => q !== null);

// Read the current customQuestions.js file
const currentFile = fs.readFileSync('src/customQuestions.js', 'utf8');

// Find where to insert the new questions (before the closing bracket of the array)
const insertIndex = currentFile.lastIndexOf('  }');
const beforeInsert = currentFile.substring(0, insertIndex);
const afterInsert = currentFile.substring(insertIndex);

// Create the new content
const newContent = beforeInsert + ',\n' + newQuestions.join(',\n') + afterInsert;

// Write the updated file
fs.writeFileSync('src/customQuestions.js', newContent);

console.log(`Successfully added ${newQuestions.length} new questions to customQuestions.js`);

