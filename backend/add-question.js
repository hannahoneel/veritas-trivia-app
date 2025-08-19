#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const questionsFile = path.join(__dirname, 'custom-questions.txt');

function addQuestion() {
  console.log('\n=== Add Custom Trivia Question ===\n');
  
  rl.question('Enter the question: ', (question) => {
    rl.question('Enter option A: ', (optionA) => {
      rl.question('Enter option B: ', (optionB) => {
        rl.question('Enter option C: ', (optionC) => {
          rl.question('Enter option D: ', (optionD) => {
            rl.question('Enter the correct answer (must match one of the options exactly): ', (correct) => {
              // Validate that correct answer matches one of the options
              const options = [optionA, optionB, optionC, optionD];
              if (!options.includes(correct)) {
                console.log('\n❌ Error: Correct answer must match one of the options exactly!');
                rl.close();
                return;
              }
              
              // Format the question line
              const questionLine = `${question}|${optionA}|${optionB}|${optionC}|${optionD}|${correct}`;
              
              // Append to file
              fs.appendFileSync(questionsFile, '\n' + questionLine);
              
              console.log('\n✅ Question added successfully!');
              console.log(`\nAdded: ${questionLine}`);
              
              rl.question('\nAdd another question? (y/n): ', (answer) => {
                if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
                  addQuestion();
                } else {
                  console.log('\n👋 Thanks for adding questions!');
                  rl.close();
                }
              });
            });
          });
        });
      });
    });
  });
}

// Check if questions file exists
if (!fs.existsSync(questionsFile)) {
  console.log('Creating new custom questions file...');
  fs.writeFileSync(questionsFile, '# Custom Trivia Questions\n# Format: Question|Option A|Option B|Option C|Option D|Correct Answer\n');
}

console.log('Welcome to the Custom Question Adder!');
console.log('This tool helps you add questions to your custom trivia bank.');
console.log(`Questions will be added to: ${questionsFile}\n`);

addQuestion();
