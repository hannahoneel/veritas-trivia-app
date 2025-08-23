const fetch = require('node-fetch');

async function testAPI() {
  console.log('Testing Open Trivia DB API...');
  
  try {
    // Test single category
    const url = 'https://opentdb.com/api.php?amount=5&type=multiple&category=9&difficulty=medium';
    console.log('Fetching from:', url);
    
    const response = await fetch(url);
    const data = await response.json();
    
    console.log('Response:', JSON.stringify(data, null, 2));
    
    if (data.results && data.results.length > 0) {
      console.log('✅ API is working! Got', data.results.length, 'questions');
    } else {
      console.log('❌ No results from API');
    }
  } catch (error) {
    console.error('❌ Error testing API:', error);
  }
}

testAPI(); 