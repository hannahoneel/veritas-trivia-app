async function testFetch() {
  console.log('Testing built-in fetch...');
  
  try {
    const response = await fetch('https://opentdb.com/api.php?amount=1&type=multiple&category=9');
    const data = await response.json();
    
    console.log('✅ Fetch is working!');
    console.log('Response:', JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('❌ Fetch error:', error);
  }
}

testFetch(); 