const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fetch = require('node-fetch');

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

// In-memory lobby state
let players = [];
let host = null;
let gameOptions = null;
let gameState = null;
let questionTimer = null;

async function fetchQuestions({ topics, difficulty }) {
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
  
  // Handle both single topic (string) and multiple topics (array)
  const topicArray = Array.isArray(topics) ? topics : [topics];
  const categories = topicArray.map(topic => categoryMap[topic] || 9);
  
  // Use difficulty string directly from frontend
  const diff = difficulty || 'medium';
  
  // Fetch questions from multiple categories
  const allQuestions = [];
  const questionsPerCategory = Math.ceil(10 / categories.length);
  
    for (const category of categories) {
    // Add randomization parameters to the API call
    const timestamp = Date.now(); // Add timestamp to prevent caching
    const url = `https://opentdb.com/api.php?amount=${questionsPerCategory}&type=multiple&category=${category}&difficulty=${diff}&t=${timestamp}`;
    
    // Add a small delay to avoid rate limiting
    if (categories.indexOf(category) > 0) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    try {
      console.log(`Fetching questions for category ${category} with URL: ${url}`);
      const res = await fetch(url);
      const data = await res.json();
      console.log(`API response for category ${category}:`, data);
      
      if (data.results && data.results.length > 0) {
        // Format questions and shuffle the order of questions themselves
        const formattedQuestions = data.results.map(q => ({
          question: q.question,
          options: shuffle([q.correct_answer, ...q.incorrect_answers]),
          correct: q.correct_answer
        }));
        
        allQuestions.push(...formattedQuestions);
        console.log(`Added ${data.results.length} questions from category ${category}`);
      } else {
        console.log(`No results for category ${category}, response:`, data);
        // Try without difficulty if the difficulty-specific call failed
        try {
          const fallbackUrl = `https://opentdb.com/api.php?amount=${questionsPerCategory}&type=multiple&category=${category}&t=${Date.now()}`;
          console.log(`Trying fallback URL: ${fallbackUrl}`);
          const fallbackRes = await fetch(fallbackUrl);
          const fallbackData = await fallbackRes.json();
          console.log(`Fallback response for category ${category}:`, fallbackData);
          
          if (fallbackData.results && fallbackData.results.length > 0) {
            const formattedQuestions = fallbackData.results.map(q => ({
              question: q.question,
              options: shuffle([q.correct_answer, ...q.incorrect_answers]),
              correct: q.correct_answer
            }));
            
            allQuestions.push(...formattedQuestions);
            console.log(`Added ${fallbackData.results.length} fallback questions from category ${category}`);
          }
        } catch (fallbackError) {
          console.error('Fallback also failed for category:', category, fallbackError);
        }
      }
    } catch (e) {
      console.error('Failed to fetch questions for category:', category, e);
    }
  }
  
  console.log(`Total questions collected: ${allQuestions.length}`);
  
  // If we got enough questions, shuffle and return first 10
  if (allQuestions.length >= 10) {
    console.log(`Returning ${allQuestions.length} real questions`);
    return shuffle(allQuestions).slice(0, 10);
  }
  
  // Fallback dummy data
  console.log(`Not enough questions (${allQuestions.length}), using dummy data`);
  return Array.from({ length: 10 }).map((_, i) => ({
    question: `Dummy Question ${i + 1}?`,
    options: shuffle(["A", "B", "C", "D"]),
    correct: "A"
  }));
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
  // Assign bonus points
  const bonusMap = [5, 3, 1];
  const bonusByUsername = {};
  correctAnswers.forEach((entry, idx) => {
    if (idx < 3) bonusByUsername[entry.username] = bonusMap[idx];
    else bonusByUsername[entry.username] = 0;
  });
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