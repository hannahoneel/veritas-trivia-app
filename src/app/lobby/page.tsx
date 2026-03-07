"use client";
import React, { useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useRouter } from "next/navigation";
import { getSocket } from "../../socket";

export default function LobbyPage() {
  const [socket] = useState(() => getSocket());
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [players, setPlayers] = useState<{ username: string; isHost: boolean }[]>([]);
  const [host, setHost] = useState<string | null>(null);
  const usernameRef = useRef(username);
  const hostRef = useRef(host);
  
  // Update refs when values change
  useEffect(() => {
    usernameRef.current = username;
  }, [username]);
  
  useEffect(() => {
    hostRef.current = host;
  }, [host]);
  const [error, setError] = useState("");
  const [gameStarted, setGameStarted] = useState(false);
  const [difficulty, setDifficulty] = useState('medium');
  const difficulties = ['easy', 'medium', 'hard'];
  
  // Custom questions configuration
  const [useCustomQuestions, setUseCustomQuestions] = useState(true);
  const [customQuestionRatio, setCustomQuestionRatio] = useState(0.3);

  // Scoring configuration
  const [speedBonus, setSpeedBonus] = useState(true);
  
  // Map display names to API category names
  const topicOptions = [
    { label: "General Knowledge", value: "General Knowledge" },
    { label: "Books", value: "Entertainment: Books" },
    { label: "Film", value: "Entertainment: Film" },
    { label: "Music", value: "Entertainment: Music" },
    { label: "Musicals & Theatres", value: "Entertainment: Musicals & Theatres" },
    { label: "Television", value: "Entertainment: Television" },
    { label: "Video Games", value: "Entertainment: Video Games" },
    { label: "Board Games", value: "Entertainment: Board Games" },
    { label: "Science & Nature", value: "Science & Nature" },
    { label: "Computers", value: "Science: Computers" },
    { label: "Mathematics", value: "Science: Mathematics" },
    { label: "Mythology", value: "Mythology" },
    { label: "Sports", value: "Sports" },
    { label: "Geography", value: "Geography" },
    { label: "History", value: "History" },
    { label: "Politics", value: "Politics" },
    { label: "Art", value: "Art" },
    { label: "Celebrities", value: "Celebrities" },
    { label: "Animals", value: "Animals" },
    { label: "Vehicles", value: "Vehicles" },
    { label: "Comics", value: "Entertainment: Comics" },
    { label: "Gadgets", value: "Science: Gadgets" },
    { label: "Japanese Anime & Manga", value: "Entertainment: Japanese Anime & Manga" },
    { label: "Cartoon & Animations", value: "Entertainment: Cartoon & Animations" }
  ];
  const [selectedTopic, setSelectedTopic] = useState<string>(topicOptions[0].value);
  const [startedOptions, setStartedOptions] = useState<{
    difficulty: string;
    topics: string[];
    useCustomQuestions?: boolean;
    customQuestionRatio?: number;
    speedBonus?: boolean;
  } | null>(null);
  const [becameHost, setBecameHost] = useState(false);
  const topics = [
    "General Knowledge",
    "Entertainment: Books",
    "Entertainment: Film",
    "Entertainment: Music",
    "Entertainment: Musicals & Theatres",
    "Entertainment: Television",
    "Entertainment: Video Games",
    "Entertainment: Board Games",
    "Science & Nature",
    "Science: Computers",
    "Science: Mathematics",
    "Mythology",
    "Sports",
    "Geography",
    "History",
    "Politics",
    "Art",
    "Celebrities",
    "Animals",
    "Vehicles",
    "Entertainment: Comics",
    "Science: Gadgets",
    "Entertainment: Japanese Anime & Manga",
    "Entertainment: Cartoon & Animations"
  ];

  const router = useRouter();

  useEffect(() => {
    // Reset lobby state when component mounts (returning from game)
    const resetLobbyState = () => {
      setJoined(false);
      setUsername("");
      setPlayers([]);
      setHost(null);
      setError("");
      setGameStarted(false);
      setStartedOptions(null);
      setBecameHost(false);
    };
    
    // Call reset on mount
    resetLobbyState();
    
    socket.on("lobby_update", (data) => {
      setPlayers(data.players);
      setHost(data.host);
      // Show a message if you just became host
      if (data.host === username) {
        setBecameHost(true);
        setTimeout(() => setBecameHost(false), 3000);
      }
    });
    socket.on("join_error", (data) => {
      setError(data.error);
      setJoined(false);
    });
    socket.on("game_started", (data) => {
      setGameStarted(true);
      setStartedOptions(data.options || null);
      console.log("Lobby - Starting game with username:", username, "host:", host);
      // Use the refs to get current values
      const currentUsername = usernameRef.current;
      const currentHost = hostRef.current;
      console.log("Lobby - Current values from refs:", currentUsername, currentHost);
      // Show the "Game is starting!" screen for 3 seconds before navigating
      setTimeout(() => {
        router.push(`/game?username=${encodeURIComponent(currentUsername)}&host=${encodeURIComponent(currentHost || '')}`);
      }, 3000);
    });
    socket.on("connect", () => setError(""));
    return () => {
      // Do not disconnect the shared socket here
    };
  }, [socket]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!username.trim()) {
      setError("Username required");
      return;
    }
    socket?.emit("join_lobby", { username: username.trim() });
    setJoined(true);
  };

  const handleStartGame = () => {
    socket?.emit("start_game", {
      difficulty,
      topics: [selectedTopic],
      useCustomQuestions,
      customQuestionRatio,
      speedBonus
    });
  };

  const handleLeaveLobby = () => {
    socket?.emit("leave_lobby");
    setJoined(false);
    setUsername("");
    setPlayers([]);
    setHost(null);
    setError("");
    setGameStarted(false);
    setStartedOptions(null);
    // socket?.disconnect(); // This line is no longer needed as socket is shared
    // setSocket(null); // This line is no longer needed as socket is shared
  };

  if (gameStarted) {
    return (
      <div style={{ maxWidth: 400, margin: "40px auto", padding: 24, borderRadius: 8, border: "1px solid #eee", background: "#fff", color: "#272938" }}>
        <h2 style={{ color: "#f44f3f", fontWeight: 700 }}>Game is starting!</h2>
        {startedOptions && (
          <div style={{ margin: "16px 0" }}>
            <div><strong>Difficulty:</strong> {startedOptions.difficulty}</div>
            <div><strong>Category:</strong> {startedOptions.topics[0]}</div>
            <div><strong>Custom Questions:</strong> {startedOptions.useCustomQuestions ? 'Yes' : 'No'}</div>
            {startedOptions.useCustomQuestions && (
              <div><strong>Custom Ratio:</strong> {Math.round((startedOptions.customQuestionRatio || 0.3) * 100)}%</div>
            )}
            <div><strong>Speed Bonus:</strong> {startedOptions.speedBonus !== false ? 'On' : 'Off'}</div>
          </div>
        )}
        <p style={{ color: "#58100f", fontWeight: 600 }}>Get ready for the first question...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 400, margin: "40px auto", padding: 24, borderRadius: 8, border: "1px solid #eee", background: "#fff", color: "#272938" }}>
      <h1 style={{ color: "#58100f", fontWeight: 800, fontSize: 28, textAlign: "center", marginBottom: 24, letterSpacing: 1 }}>Veritas Trivia App</h1>
      <h2 style={{ color: "#f44f3f", fontWeight: 700 }}>Trivia Lobby</h2>
      
      {!joined ? (
        <form onSubmit={handleJoin}>
          <input
            type="text"
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{ width: "100%", padding: 8, marginBottom: 8, borderRadius: 4, border: "1px solid #ccc", color: "#272938", background: "#fff", fontWeight: 600 }}
          />
          <button type="submit" style={{ width: "100%", padding: 10, background: "#f44f3f", color: "#fff", border: "none", borderRadius: 4, fontWeight: 700 }}>
            Join Lobby
          </button>
          {error && <div style={{ color: "#f44f3f", marginTop: 8 }}>{error}</div>}
        </form>
      ) : (
        <>
          <div style={{ 
            background: "#f8f9fa", 
            padding: 16, 
            borderRadius: 6, 
            marginBottom: 20, 
            border: "1px solid #e9ecef",
            color: "#272938"
          }}>
            <h3 style={{ color: "#58100f", fontWeight: 700, marginBottom: 12, fontSize: 16 }}>Scoring System</h3>
            {host === username ? (
              <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.5 }}>
                <li><strong>10 points</strong> for each correct answer</li>
                {speedBonus ? (
                  <>
                    <li><strong>5 bonus points</strong> for being the first to answer correctly</li>
                    <li><strong>3 bonus points</strong> for being the second to answer correctly</li>
                    <li><strong>1 bonus point</strong> for being the third to answer correctly</li>
                  </>
                ) : (
                  <li>Everyone who answers correctly gets <strong>equal points</strong> — no speed bonus</li>
                )}
              </ul>
            ) : (
              <div style={{ lineHeight: 1.6 }}>
                <p style={{ margin: "0 0 8px 0" }}><strong>10 points</strong> for each correct answer.</p>
                <p style={{ margin: "0 0 4px 0", fontSize: 13, color: "#555" }}>If the host enables <strong>speed bonus</strong>, additional points are awarded to the fastest correct answers:</p>
                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#555" }}>
                  <li>+5 for 1st, +3 for 2nd, +1 for 3rd</li>
                </ul>
                <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#555" }}>If speed bonus is off, everyone gets a flat <strong>10 points</strong> per correct answer.</p>
              </div>
            )}
          </div>
          <div style={{ marginBottom: 16 }}>
            <strong style={{ color: '#272938' }}>Players in Lobby:</strong>
            <ul>
              {players.map((p) => (
                <li key={p.username} style={{ color: p.isHost ? "#58100f" : "#272938", fontWeight: p.isHost ? 700 : 400 }}>
                  {p.username} {p.isHost && <span style={{ color: "#f44f3f", fontWeight: 700 }}>(Host)</span>}
                </li>
              ))}
            </ul>
            {host === username && <div style={{ color: "#f44f3f", fontWeight: "bold" }}>You are the host!</div>}
            {host !== username && joined && (
              <button
                onClick={() => {
                  console.log("Takeover as host clicked", username);
                  socket.emit("takeover_host");
                }}
                style={{ marginTop: 8, background: "#f44f3f", color: "#fff", border: "none", borderRadius: 4, padding: "8px 18px", fontWeight: 700, cursor: "pointer" }}
              >
                Take Over as Host
              </button>
            )}
            {becameHost && (
              <div style={{ color: "#58100f", fontWeight: 700, marginTop: 8 }}>
                You are now the host!
              </div>
            )}
          </div>
          {host === username && (
            <>
              <div style={{ marginBottom: 8 }}>
                <label>
                  <span style={{ fontWeight: 700, color: '#272938' }}>Difficulty:</span>
                  <select
                    value={difficulty}
                    onChange={e => setDifficulty(e.target.value)}
                    style={{ width: "100%", padding: 6, borderRadius: 4, border: "1px solid #ccc", marginLeft: 8, color: "#272938", background: "#fff", fontWeight: 600 }}
                  >
                    {difficulties.map(d => (
                      <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label>
                  <span style={{ fontWeight: 700, color: '#272938' }}>Category:</span>
                  <select
                    value={selectedTopic}
                    onChange={e => setSelectedTopic(e.target.value)}
                    style={{ width: "100%", padding: 6, borderRadius: 4, border: "1px solid #ccc", marginTop: 8, color: "#272938", background: "#fff", fontWeight: 600 }}
                  >
                    {topicOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              
              {/* Custom Questions Configuration */}
              <div style={{ 
                background: "#f0f8ff", 
                padding: 12, 
                borderRadius: 6, 
                marginBottom: 16, 
                border: "1px solid #b3d9ff",
                color: "#272938"
              }}>
                <h4 style={{ color: "#58100f", fontWeight: 700, marginBottom: 8, fontSize: 14 }}>Custom Questions</h4>
                
                <div style={{ marginBottom: 8 }}>
                  <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={useCustomQuestions}
                      onChange={e => setUseCustomQuestions(e.target.checked)}
                      style={{ marginRight: 8 }}
                    />
                    <span style={{ fontWeight: 600, color: '#272938' }}>Use custom questions</span>
                  </label>
                </div>
                
                {useCustomQuestions && (
                  <div style={{ marginBottom: 8 }}>
                    <label>
                      <span style={{ fontWeight: 600, color: '#272938', fontSize: 12 }}>Custom question ratio: {Math.round(customQuestionRatio * 100)}%</span>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={customQuestionRatio}
                        onChange={e => setCustomQuestionRatio(parseFloat(e.target.value))}
                        style={{ width: "100%", marginTop: 4 }}
                      />
                    </label>
                  </div>
                )}
              </div>
              {/* Scoring Configuration */}
              <div style={{
                background: "#fff8f0",
                padding: 12,
                borderRadius: 6,
                marginBottom: 16,
                border: "1px solid #ffd9b3",
                color: "#272938"
              }}>
                <h4 style={{ color: "#58100f", fontWeight: 700, marginBottom: 8, fontSize: 14 }}>Scoring</h4>
                <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={speedBonus}
                    onChange={e => setSpeedBonus(e.target.checked)}
                    style={{ marginRight: 8 }}
                  />
                  <span style={{ fontWeight: 600, color: '#272938' }}>Speed bonus (reward fastest correct answers)</span>
                </label>
              </div>

              <button
                onClick={handleStartGame}
                style={{
                  width: "100%",
                  padding: 10,
                  background: "#58100f",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  marginBottom: 8,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Start Game
              </button>
            </>
          )}
          <button onClick={handleLeaveLobby} style={{ width: "100%", padding: 10, background: "#eee", color: "#272938", border: "none", borderRadius: 4, marginTop: 8, fontWeight: 700 }}>
            Leave Lobby
          </button>
          {error && <div style={{ color: "#f44f3f", marginTop: 8 }}>{error}</div>}
        </>
      )}
    </div>
  );
} 