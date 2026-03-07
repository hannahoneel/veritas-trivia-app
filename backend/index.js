const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins for dev; restrict in prod
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Trivia backend is running!');
});

// Endpoint to reload custom questions
app.post('/reload-custom-questions', (req, res) => {
  try {
    customQuestions = loadCustomQuestions();
    res.json({ 
      success: true, 
      message: `Reloaded ${customQuestions.length} custom questions`,
      customQuestionCount: customQuestions.length
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Endpoint to get custom questions info
app.get('/custom-questions-info', (req, res) => {
  res.json({
    customQuestionCount: customQuestions.length,
    customQuestionsLoaded: customQuestionsLoaded,
    sampleQuestions: customQuestions.slice(0, 3).map(q => ({
      question: q.question,
      options: q.options,
      correct: q.correct
    }))
  });
});

// In-memory lobby state
let players = [];
let host = null;
let gameOptions = null;
let gameState = null;
let questionTimer = null;

// Custom questions cache
let customQuestions = [];
let customQuestionsLoaded = false;

// Load custom questions from file
function loadCustomQuestions() {
  try {
    const questionsPath = path.join(__dirname, 'custom-questions.txt');
    if (!fs.existsSync(questionsPath)) {
      console.log('Custom questions file not found, using API questions only');
      return [];
    }
    
    const fileContent = fs.readFileSync(questionsPath, 'utf8');
    const lines = fileContent.split('\n').filter(line => line.trim() && !line.startsWith('#'));
    
    const questions = lines.map(line => {
      const parts = line.split('|');
      if (parts.length === 6) {
        return {
          question: parts[0].trim(),
          options: shuffle([parts[1].trim(), parts[2].trim(), parts[3].trim(), parts[4].trim()]),
          correct: parts[5].trim()
        };
      }
      return null;
    }).filter(q => q !== null);
    
    console.log(`Loaded ${questions.length} custom questions`);
    return questions;
  } catch (error) {
    console.error('Error loading custom questions:', error);
    return [];
  }
}

// Load custom questions on startup
customQuestions = loadCustomQuestions();
customQuestionsLoaded = true;

async function fetchQuestions({ topics, difficulty, useCustomQuestions = true, customQuestionRatio = 0.3 }) {
  // Map topic to Open Trivia DB category
  const categoryMap = {
    'General Knowledge': 9,
    'Entertainment: Books': 10,
    'Entertainment: Film': 11,
    'Entertainment: Music': 12,
    'Entertainment: Musicals & Theatres': 13,
    'Entertainment: Television': 14,
    'Entertainment: Video Games': 15,
    'Entertainment: Board Games': 16,
    'Science & Nature': 17,
    'Science: Computers': 18,
    'Science: Mathematics': 19,
    'Mythology': 20,
    'Sports': 21,
    'Geography': 22,
    'History': 23,
    'Politics': 24,
    'Art': 25,
    'Celebrities': 26,
    'Animals': 27,
    'Vehicles': 28,
    'Entertainment: Comics': 29,
    'Science: Gadgets': 30,
    'Entertainment: Japanese Anime & Manga': 31,
    'Entertainment: Cartoon & Animations': 32
  };
  
  // Get the single topic (first one if array, or the topic if string)
  const topic = Array.isArray(topics) ? topics[0] : topics;
  const category = categoryMap[topic] || 9;
  
  // Use difficulty string directly from frontend
  const diff = difficulty || 'medium';
  
  console.log(`Fetching questions for category ${category} (${topic}) with difficulty ${diff}`);
  
  let allQuestions = [];
  
  // Add custom questions if enabled and available
  if (useCustomQuestions && customQuestions.length > 0) {
    const customQuestionsToUse = shuffle([...customQuestions]);
    const customCount = Math.min(Math.floor(10 * customQuestionRatio), customQuestionsToUse.length);
    const customQuestionsWithSource = customQuestionsToUse.slice(0, customCount).map(q => ({
      ...q,
      source: 'custom-file'
    }));
    allQuestions.push(...customQuestionsWithSource);
    console.log(`Added ${customCount} custom questions from file`);
    console.log(`Custom questions sample:`, customQuestionsWithSource.slice(0, 2).map(q => ({ 
      question: q.question.substring(0, 50) + '...', 
      source: q.source 
    })));
  }
  
  // Calculate how many API questions we need
  const apiQuestionCount = 10 - allQuestions.length;
  
  if (apiQuestionCount > 0) {
    // Single API call for remaining questions
    const url = `https://opentdb.com/api.php?amount=${apiQuestionCount}&type=multiple&category=${category}&difficulty=${diff}&t=${Date.now()}`;
    
    try {
      console.log(`Fetching ${apiQuestionCount} API questions with URL: ${url}`);
      const res = await fetch(url);
      const data = await res.json();
      console.log(`API response:`, data);
      
      if (data.results && data.results.length > 0) {
        // Format questions and shuffle the order of questions themselves
        const formattedQuestions = data.results.map(q => ({
          question: q.question,
          options: shuffle([q.correct_answer, ...q.incorrect_answers]),
          correct: q.correct_answer,
          source: 'api'
        }));
        
        allQuestions.push(...formattedQuestions);
        console.log(`Successfully fetched ${data.results.length} API questions from Open Trivia DB`);
        console.log(`API questions sample:`, formattedQuestions.slice(0, 2).map(q => ({ 
          question: q.question.substring(0, 50) + '...', 
          source: q.source 
        })));
      } else {
        console.log(`No API results, response:`, data);
        
        // Log specific response codes for debugging
        if (data.response_code !== undefined) {
          const responseCodeMessages = {
            0: "Success",
            1: "No Results",
            2: "Invalid Parameter",
            3: "Token Not Found",
            4: "Token Empty",
            5: "Too Many Requests"
          };
          console.log(`Response code ${data.response_code}: ${responseCodeMessages[data.response_code] || 'Unknown'}`);
        }
        
        // Try without difficulty if the difficulty-specific call failed
        try {
          const fallbackUrl = `https://opentdb.com/api.php?amount=${apiQuestionCount}&type=multiple&category=${category}&t=${Date.now()}`;
          console.log(`Trying fallback URL: ${fallbackUrl}`);
          const fallbackRes = await fetch(fallbackUrl);
          const fallbackData = await fallbackRes.json();
          console.log(`Fallback response:`, fallbackData);
          
          if (fallbackData.results && fallbackData.results.length > 0) {
            const formattedQuestions = fallbackData.results.map(q => ({
              question: q.question,
              options: shuffle([q.correct_answer, ...q.incorrect_answers]),
              correct: q.correct_answer,
              source: 'api-fallback'
            }));
            
            allQuestions.push(...formattedQuestions);
            console.log(`Successfully fetched ${fallbackData.results.length} fallback API questions (no difficulty filter)`);
            console.log(`Fallback API questions sample:`, formattedQuestions.slice(0, 2).map(q => ({ 
              question: q.question.substring(0, 50) + '...', 
              source: q.source 
            })));
          }
        } catch (fallbackError) {
          console.error('Fallback also failed:', fallbackError);
        }
      }
    } catch (e) {
      console.error('Failed to fetch API questions:', e);
    }
  }
  
  // If we still don't have enough questions, add more custom questions or fallback
  if (allQuestions.length < 10) {
    const remaining = 10 - allQuestions.length;
    if (customQuestions.length > 0) {
      const additionalCustom = shuffle([...customQuestions]).slice(0, remaining).map(q => ({
        ...q,
        source: 'custom-file-additional'
      }));
      allQuestions.push(...additionalCustom);
      console.log(`Added ${additionalCustom.length} additional custom questions to fill remaining slots`);
      console.log(`Additional custom questions sample:`, additionalCustom.slice(0, 2).map(q => ({ 
        question: q.question.substring(0, 50) + '...', 
        source: q.source 
      })));
    } else {
      // Fallback dummy data
      console.log(`Using fallback dummy data for ${remaining} questions (API failed and no custom questions available)`);
      const fallbackQuestions = Array.from({ length: remaining }).map((_, i) => ({
        question: `Dummy Question ${i + 1}?`,
        options: shuffle(["A", "B", "C", "D"]),
        correct: "A"
      }));
      allQuestions.push(...fallbackQuestions);
      console.log(`Dummy questions created:`, fallbackQuestions.map(q => ({ question: q.question })));
    }
  }
  
  console.log(`Total questions prepared: ${allQuestions.length}`);
  return shuffle(allQuestions);
}

function shuffle(arr) {
  return arr.map(v => [Math.random(), v]).sort().map(a => a[1]);
}

function sendQuestion() {
  if (!gameState) return;
  const q = gameState.questions[gameState.current];
  gameState.answers = {}; // Reset answers for this question
  gameState.questionStartTime = Date.now(); // Store the start time for this question
  gameState.finishingQuestion = false; // Reset the finishing flag
  
  console.log(`Sending question ${gameState.current + 1} of ${gameState.questions.length}`);
  
  io.emit('question', {
    number: gameState.current + 1,
    total: gameState.questions.length,
    question: q.question,
    options: q.options,
    time: 20
  });
  // Clear any existing timer before creating a new one
  if (questionTimer) {
    clearTimeout(questionTimer);
    if (gameState) {
      console.log(`Cleared existing timer for question ${gameState.current + 1}`);
    }
  }
  
  // Start 20s timer - always give exactly 20 seconds
  questionTimer = setTimeout(() => {
    if (gameState) {
      console.log(`Timer finished for question ${gameState.current + 1}`);
      finishQuestion(gameState.questionStartTime);
    }
  }, 20000);
}

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Player joins lobby
  socket.on('join_lobby', ({ username }) => {
    if (!username || typeof username !== 'string') {
      socket.emit('join_error', { error: 'Invalid username.' });
      return;
    }
    if (players.find((p) => p.username === username)) {
      socket.emit('join_error', { error: 'Username already taken.' });
      return;
    }
    
    // Prevent joining if a game is in progress
    if (gameState && gameState.started) {
      socket.emit('join_error', { error: 'A game is currently in progress. Please wait for it to finish.' });
      return;
    }
    
    const isHost = players.length === 0;
    if (isHost) host = username;
    const player = { username, isHost, socketId: socket.id };
    players.push(player);
    socket.data.username = username;
    // Broadcast updated lobby
    io.emit('lobby_update', {
      players: players.map((p) => ({ username: p.username, isHost: p.isHost })),
      host
    });
  });

  // Host starts the game (placeholder)
  socket.on('start_game', async (options) => {
    const username = socket.data.username;
    if (username !== host) {
      socket.emit('join_error', { error: 'Only the host can start the game.' });
      return;
    }
    // Store and broadcast game options
    gameOptions = options;
    // Debug logging for development (can be removed for production)
    console.log(`Game started with ${customQuestions.length} custom questions available`);
    // Fetch questions and start game state
    const questions = await fetchQuestions(options);
    gameState = {
      questions,
      current: 0,
      answers: {}, // { username: { answer, time } }
      scores: players.reduce((acc, p) => { acc[p.username] = 0; return acc; }, {}),
      started: true,
      options,
      ready: new Set()
    };
    io.emit('game_started', { options: gameOptions });
    // Wait for all players to be ready before sending first question
  });

  // Player signals ready for first question
  socket.on('ready_for_question', () => {
    if (!gameState || !gameState.started) return;
    const username = socket.data.username;
    if (!username) return;
    
    // Only allow players who were in the original game to signal ready
    if (!gameState.scores.hasOwnProperty(username)) {
      console.log(`Player ${username} tried to join mid-game, ignoring ready signal`);
      return;
    }
    
    gameState.ready.add(username);
    // When all players are ready, send the first question
    const allReady = players.every(p => gameState.ready.has(p.username));
    if (allReady) {
      sendQuestion();
    }
  });

  // Host stops the game
  socket.on('stop_game', () => {
    const username = socket.data.username;
    if (username !== host) {
      socket.emit('join_error', { error: 'Only the host can stop the game.' });
      return;
    }
    io.emit('game_stopped');
    gameState = null;
    // Clear lobby after game stopped
    players = [];
    host = null;
  });

  // Player exits the game
  socket.on('exit_game', () => {
    const username = socket.data.username;
    if (!username) return;
    // Remove player from scores (if game is running)
    if (gameState && gameState.scores) {
      delete gameState.scores[username];
    }
    socket.emit('game_stopped');
    // Optionally, you could also remove from players array here if you want to kick from lobby
  });

  // Player leaves lobby
  socket.on('leave_lobby', () => {
    const username = socket.data.username;
    if (!username) return;
    players = players.filter((p) => p.username !== username);
    // If host left, assign new host
    if (username === host) {
      if (players.length > 0) {
        players[0].isHost = true;
        host = players[0].username;
      } else {
        host = null;
      }
    }
    // Broadcast updated lobby
    io.emit('lobby_update', {
      players: players.map((p) => ({ username: p.username, isHost: p.isHost })),
      host
    });
    // Remove username from socket data
    socket.data.username = null;
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const username = socket.data.username;
    if (!username) return;
    players = players.filter((p) => p.username !== username);
    // If host left, assign new host
    if (username === host) {
      if (players.length > 0) {
        players[0].isHost = true;
        host = players[0].username;
      } else {
        host = null;
      }
    }
    // Broadcast updated lobby
    io.emit('lobby_update', {
      players: players.map((p) => ({ username: p.username, isHost: p.isHost })),
      host
    });
  });

  // Player submits answer
  socket.on('answer', ({ answer }) => {
    if (!gameState || !gameState.started) return;
    const username = socket.data.username;
    if (!username) return;
    
    const currentTime = Math.floor((Date.now() - gameState.questionStartTime) / 1000);
    const q = gameState.questions[gameState.current];
    const isCorrectAnswer = answer === q.correct;
    
    console.log(`Player ${username} answered question ${gameState.current + 1}: ${answer} (correct: ${isCorrectAnswer})`);
    
    // If this is their first answer
    if (!gameState.answers[username]) {
      gameState.answers[username] = { answer, time: currentTime };
      // Broadcast submission status to all players
      const submissions = Object.keys(gameState.answers).map(name => ({
        username: name,
        time: gameState.answers[name].time
      })).sort((a, b) => a.time - b.time);
      
      io.emit('submission_update', { submissions });
    } else {
      // They're switching answers
      if (isCorrectAnswer) {
        // Switching to correct answer - record this as the new correct time
        gameState.answers[username] = { answer, time: currentTime };
      } else {
        // Switching to wrong answer - record the wrong answer time
        gameState.answers[username] = { answer, time: currentTime };
      }
    }
    
    // No early finish - everyone gets exactly 20 seconds
  });

  // Player takes over as host
  socket.on('takeover_host', () => {
    const username = socket.data.username;
    if (!username) return;
    host = username;
    players.forEach(p => { p.isHost = (p.username === username); });
    io.emit('lobby_update', {
      players: players.map((p) => ({ username: p.username, isHost: p.isHost })),
      host
    });
  });

  // Host skips the question timer
  socket.on('skip_timer', () => {
    const username = socket.data.username;
    if (username !== host) return;
    if (!gameState || !gameState.started) return;
    if (gameState.finishingQuestion) return;
    // Clear the existing timer and finish immediately
    if (questionTimer) {
      clearTimeout(questionTimer);
      questionTimer = null;
    }
    console.log(`Host ${username} skipped timer for question ${gameState.current + 1}`);
    finishQuestion(gameState.questionStartTime);
  });

  // Check if player is in current game
  socket.on('check_game_status', ({ username }) => {
    if (!username) return;
    
    const isInGame = gameState && gameState.started && 
                     (players.some(p => p.username === username) || 
                      Object.keys(gameState.scores).includes(username));
    
    socket.emit('game_status', { 
      inGame: isInGame,
      message: isInGame ? "You are in the game" : "You are not in the current game"
    });
  });
});

function finishQuestion(startTime) {
  if (!gameState) return;
  
  // Prevent multiple finishQuestion calls for the same question
  if (gameState.finishingQuestion) {
    console.log(`Already finishing question ${gameState.current + 1}, skipping duplicate call`);
    return;
  }
  
  gameState.finishingQuestion = true;
  const q = gameState.questions[gameState.current];
  console.log(`Finishing question ${gameState.current + 1} of ${gameState.questions.length}`);
  const results = [];
  // Gather all correct answers with their times
  const correctAnswers = Object.entries(gameState.answers)
    .filter(([username, ans]) => ans.answer === q.correct)
    .map(([username, ans]) => ({ username, time: ans.time }));
  // Sort by time ascending (fastest first)
  correctAnswers.sort((a, b) => a.time - b.time);
  // Assign bonus points (only if speedBonus option is enabled)
  const speedBonusEnabled = gameState.options && gameState.options.speedBonus !== false;
  const bonusMap = [5, 3, 1];
  const bonusByUsername = {};
  if (speedBonusEnabled) {
    correctAnswers.forEach((entry, idx) => {
      if (idx < 3) bonusByUsername[entry.username] = bonusMap[idx];
      else bonusByUsername[entry.username] = 0;
    });
  }
  Object.entries(gameState.scores).forEach(([username]) => {
    const ans = gameState.answers[username];
    let correct = false;
    let points = 0;
    let time = 20;
    if (ans) {
      correct = ans.answer === q.correct;
      time = ans.time;
      if (correct) {
        points = 10 + (bonusByUsername[username] || 0);
      }
    }
    if (correct) gameState.scores[username] += points;
    results.push({ username, answer: ans ? ans.answer : null, correct, points, time });
  });
  io.emit('question_result', {
    correct: q.correct,
    results,
    scores: gameState.scores
  });
  // Next question or end game
  const isLastQuestion = gameState.current + 1 >= gameState.questions.length;
  const delay = isLastQuestion ? 2000 : 15000; // 2 seconds for last question, 15 seconds for others (increased from 10)
  
  setTimeout(async () => {
    if (!gameState) return;
    console.log(`Moving to next question. Current: ${gameState.current + 1}, Total: ${gameState.questions.length}`);
    if (gameState.current + 1 < gameState.questions.length) {
      const oldCurrent = gameState.current;
      gameState.current++;
      console.log(`Proceeding from question ${oldCurrent + 1} to question ${gameState.current + 1}`);
      sendQuestion();
    } else {
      // Game over
      const leaderboard = Object.entries(gameState.scores)
        .map(([username, score]) => ({ username, score }))
        .sort((a, b) => b.score - a.score);
      
      // Get celebration GIF
      const celebrationGif = await getCelebrationGif();
      
      io.emit('game_over', { 
        leaderboard: leaderboard.slice(0, 3), 
        all: leaderboard,
        celebrationGif,
        host 
      });
      gameState = null;
      // Clear lobby after game over
      players = [];
      host = null;
    }
  }, delay); // Show results for 2s (last question) or 10s (other questions)
}

const GIPHY_API_KEY = "o4KYFUHKvNK0kmWuZvYPIbuvPANbC3JB";

async function getCelebrationGif() {
  if (!GIPHY_API_KEY) return null;
  
  try {
    const response = await fetch(
      `https://api.giphy.com/v1/gifs/random?api_key=${GIPHY_API_KEY}&tag=celebration&rating=g`
    );
    const data = await response.json();
    return data.data.images.original.url;
  } catch (error) {
    console.error('Failed to fetch GIF:', error);
    return null;
  }
}

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
}); 