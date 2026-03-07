"use client";
import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getSocket } from "../../socket";

interface GameQuestion {
  number: number;
  total: number;
  question: string;
  options: string[];
  time: number;
}
interface GameResult {
  correct: string;
  results: Array<{ username: string; answer: string | null; correct: boolean; points: number; time: number }>;
  scores: Record<string, number>;
}

interface Submission {
  username: string;
  time: number;
}
interface LeaderboardEntry {
  username: string;
  score: number;
}

export default function GamePageWrapper() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <GamePage />
    </Suspense>
  );
}

function GamePage() {
  const [socket] = useState(() => getSocket());
  const [question, setQuestion] = useState<GameQuestion | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [timer, setTimer] = useState(20);
  const [result, setResult] = useState<GameResult | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [gameOver, setGameOver] = useState(false);
  const [finalLeaderboard, setFinalLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [showThanks, setShowThanks] = useState(false);
  const [celebrationGif, setCelebrationGif] = useState<string | null>(null);
  const [currentHost, setCurrentHost] = useState<string>("");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const username = searchParams.get("username") || "";
  const host = searchParams.get("host") || "";
  
  // Debug logging
  console.log("Game page - username:", username, "host:", host, "currentHost:", currentHost);
  console.log("Game page - URL params:", window.location.search);

  useEffect(() => {
    // Check if we're rejoining a game in progress
    const checkGameStatus = () => {
      socket.emit("check_game_status", { username });
    };
    
    // Notify backend that this player is ready for the first question
    socket.emit("ready_for_question");
    
    const handleQuestion = (q: GameQuestion) => {
      console.log("Received question:", q);
      setQuestion(q);
      setSelected(null);
      setResult(null);
      setTimer(q.time);
      setSubmissions([]); // Reset submissions for new question
    };
    const handleResult = (data: GameResult) => {
      console.log("Received question_result:", data);
      setResult(data);
      setScores(data.scores);
    };
    const handleGameStatus = (data: { inGame: boolean; message?: string }) => {
      if (!data.inGame) {
        // Player is not in the current game, redirect to lobby
        alert("You have been disconnected from the game. Redirecting to lobby.");
        router.push("/lobby");
      }
    };
    
    socket.on("question", handleQuestion);
    socket.on("question_result", handleResult);
    socket.on("game_status", handleGameStatus);
    socket.on("submission_update", (data: { submissions: Submission[] }) => {
      setSubmissions(data.submissions);
    });
    socket.on("game_over", (data) => {
      setGameOver(true);
      setFinalLeaderboard(data.leaderboard);
      setCelebrationGif(data.celebrationGif || null);
      setCurrentHost(data.host || "");
    });
    socket.on("game_stopped", () => {
      router.push("/lobby");
    });
    
    // Check game status after a short delay
    setTimeout(checkGameStatus, 1000);
    
    return () => {
      socket.off("question", handleQuestion);
      socket.off("question_result", handleResult);
      socket.off("game_status", handleGameStatus);
      socket.off("submission_update");
      socket.off("game_over");
      socket.off("game_stopped");
    };
  }, [socket, router, username]);

  useEffect(() => {
    if (!question) return;
    setTimer(question.time);
    const interval = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [question]);

  // Remove the auto-redirect effect
  // No auto-redirect; leaderboard will persist

  const handleAnswer = (option: string) => {
    if (!socket || result) return;
    setSelected(option);
    socket.emit("answer", { answer: option });
  };

  const handleStopGame = () => {
    socket?.emit("stop_game");
  };
  const handleSkipTimer = () => {
    socket?.emit("skip_timer");
  };
  const handleExitGame = () => {
    socket?.emit("exit_game");
    router.push("/lobby");
  };

  const handleReturnToLobby = () => {
    socket.disconnect();
    router.push("/lobby");
  };

  return (
    <div style={{ maxWidth: 500, margin: "40px auto", padding: 24, borderRadius: 8, border: "1px solid #eee", background: "#fff", color: "#272938" }}>
      <h1 style={{ color: "#58100f", fontWeight: 800, fontSize: 28, textAlign: "center", marginBottom: 24, letterSpacing: 1 }}>Veritas Trivia App</h1>
      {question && !gameOver && (
        <>
          <h2 style={{ color: "#f44f3f", fontWeight: 700 }}>Question {question.number} / {question.total}</h2>
          <div style={{ margin: "16px 0", color: "#272938" }} dangerouslySetInnerHTML={{ __html: question.question }} />
          <div style={{ marginBottom: 16 }}>
            {question.options.map((opt: string) => {
              // Default button style
              const buttonStyle = {
                display: "block",
                width: "100%",
                marginBottom: 8,
                padding: 10,
                background: selected === opt ? "#3A3D4A" : "#f7f7f7",
                color: selected === opt ? "#fff" : "#272938",
                border: selected === opt ? "2px solid #3A3D4A" : "1px solid #ccc",
                borderRadius: 4,
                cursor: result ? "not-allowed" : "pointer",
                fontWeight: 600,
                fontSize: 16
              };
              // Only apply result highlighting if result is present (i.e., after timer is done and answer is revealed)
              if (result) {
                if (opt === selected && selected === result.correct) {
                  // User's selected answer and it's correct
                  buttonStyle.background = "#4caf50"; // green
                  buttonStyle.color = "#fff";
                  buttonStyle.border = "2px solid #388e3c";
                } else if (opt === selected && selected !== result.correct) {
                  // User's selected answer and it's wrong
                  buttonStyle.background = "#f44336"; // red
                  buttonStyle.color = "#fff";
                  buttonStyle.border = "2px solid #b71c1c";
                } else if (opt === result.correct) {
                  // Show the correct answer (if not selected)
                  buttonStyle.background = "#c8e6c9"; // light green
                  buttonStyle.color = "#272938";
                  buttonStyle.border = "2px solid #388e3c";
                }
              }
              return (
                <button
                  key={opt}
                  onClick={() => handleAnswer(opt)}
                  disabled={!!result}
                  style={buttonStyle}
                  dangerouslySetInnerHTML={{ __html: opt }}
                />
              );
            })}
          </div>
          <div style={{ marginBottom: 16, color: "#272938" }}>
            <strong>Time left:</strong> {timer}s
          </div>
          
          {/* Submission Status */}
          {submissions.length > 0 && (
            <div style={{ 
              marginBottom: 16, 
              padding: 12, 
              background: "#f8f9fa", 
              borderRadius: 6, 
              border: "1px solid #e9ecef" 
            }}>
              <div style={{ fontWeight: 600, color: "#58100f", marginBottom: 8 }}>
                Answered ({submissions.length}/{Object.keys(scores).length}):
              </div>
              <div style={{ fontSize: 14, color: "#272938" }}>
                {submissions.map((sub, index) => (
                  <span key={sub.username}>
                    <span style={{ fontWeight: 600 }}>{sub.username}</span>
                    {index < submissions.length - 1 ? ", " : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
            {result && !gameOver && (
        <div style={{ marginTop: 16, color: "#272938" }}>
          <div><strong>Correct Answer:</strong> <span style={{ color: "#4caf50", fontWeight: 700 }} dangerouslySetInnerHTML={{ __html: result.correct }} /></div>
          <div style={{ margin: "8px 0" }}>
            <strong>Correctly Answered By:</strong> {
              (() => {
                const correctAnswers = result.results.filter(r => r.correct);
                if (correctAnswers.length === 0) {
                  return <span style={{ color: "#666" }}>None</span>;
                }
                return correctAnswers.map((r, index) => (
                  <span key={r.username}>
                    <span style={{ fontWeight: 600 }}>
                      {r.username} (+{r.points})
                    </span>
                    {index < correctAnswers.length - 1 ? ", " : ""}
                  </span>
                ));
              })()
            }
          </div>
          <h4 style={{ color: "#58100f", fontWeight: 700 }}>Leaderboard</h4>
          <ol style={{ color: "#272938" }}>
            {Object.entries(result.scores)
              .sort((a: [string, number], b: [string, number]) => b[1] - a[1])
              .map(([username, score]: [string, number]) => (
                <li key={username} style={{ color: "#272938" }}>{username}: {score} pts</li>
              ))}
          </ol>
        </div>
      )}
      <div style={{ marginTop: 24, display: "flex", justifyContent: "space-between", gap: 12 }}>
        {(username === host || username === currentHost) ? (
          <button onClick={handleStopGame} style={{ background: "#f7f7f7", color: "#58100f", border: "1px solid #ccc", borderRadius: 4, padding: "10px 20px", fontWeight: 500, boxShadow: "none" }}>
            Stop Game
          </button>
        ) : (
          <button onClick={handleExitGame} style={{ background: "#eee", color: "#272938", border: "none", borderRadius: 4, padding: "10px 20px", fontWeight: 700 }}>
            Exit Game
          </button>
        )}
        {(username === host || username === currentHost) && question && !result && !gameOver && (
          <button onClick={handleSkipTimer} style={{ background: "#f7f7f7", color: "#58100f", border: "1px solid #ccc", borderRadius: 4, padding: "10px 20px", fontWeight: 500, boxShadow: "none" }}>
            Skip
          </button>
        )}
      </div>
      {gameOver && (
        <div style={{ marginTop: 32, textAlign: "center" }}>
          <h1 style={{ color: "#58100f", fontWeight: 800, fontSize: 32, marginBottom: 32, textAlign: "center" }}>
            🎉 Thanks for Playing! 🎉
          </h1>
          
          {/* Podium */}
          <div style={{ 
            display: "flex", 
            justifyContent: "center", 
            alignItems: "flex-end", 
            gap: 8, 
            marginBottom: 32,
            height: 200
          }}>
            {/* 2nd Place */}
            {finalLeaderboard[1] && (
              <div style={{ 
                display: "flex", 
                flexDirection: "column", 
                alignItems: "center",
                width: 120
              }}>
                <div style={{ 
                  background: "#C0C0C0", 
                  color: "#333", 
                  padding: "8px 12px", 
                  borderRadius: "8px 8px 0 0", 
                  fontWeight: 700, 
                  fontSize: 14,
                  textAlign: "center",
                  minHeight: 40,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {finalLeaderboard[1].username}
                </div>
                <div style={{ 
                  background: "#C0C0C0", 
                  height: 80, 
                  width: 120, 
                  borderRadius: "8px 8px 0 0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#333"
                }}>
                  2nd
                </div>
                <div style={{ 
                  background: "#C0C0C0", 
                  height: 40, 
                  width: 120, 
                  borderRadius: "0 0 8px 8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  fontWeight: 600,
                  color: "#333"
                }}>
                  {finalLeaderboard[1].score} pts
                </div>
              </div>
            )}
            
            {/* 1st Place */}
            {finalLeaderboard[0] && (
              <div style={{ 
                display: "flex", 
                flexDirection: "column", 
                alignItems: "center",
                width: 140
              }}>
                <div style={{ 
                  background: "#FFD700", 
                  color: "#333", 
                  padding: "8px 12px", 
                  borderRadius: "8px 8px 0 0", 
                  fontWeight: 700, 
                  fontSize: 16,
                  textAlign: "center",
                  minHeight: 40,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {finalLeaderboard[0].username}
                </div>
                <div style={{ 
                  background: "#FFD700", 
                  height: 120, 
                  width: 140, 
                  borderRadius: "8px 8px 0 0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 28,
                  fontWeight: 700,
                  color: "#333"
                }}>
                  1st
                </div>
                <div style={{ 
                  background: "#FFD700", 
                  height: 40, 
                  width: 140, 
                  borderRadius: "0 0 8px 8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                  fontWeight: 600,
                  color: "#333"
                }}>
                  {finalLeaderboard[0].score} pts
                </div>
              </div>
            )}
            
            {/* 3rd Place */}
            {finalLeaderboard[2] && (
              <div style={{ 
                display: "flex", 
                flexDirection: "column", 
                alignItems: "center",
                width: 120
              }}>
                <div style={{ 
                  background: "#CD7F32", 
                  color: "#333", 
                  padding: "8px 12px", 
                  borderRadius: "8px 8px 0 0", 
                  fontWeight: 700, 
                  fontSize: 14,
                  textAlign: "center",
                  minHeight: 40,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {finalLeaderboard[2].username}
                </div>
                <div style={{ 
                  background: "#CD7F32", 
                  height: 60, 
                  width: 120, 
                  borderRadius: "8px 8px 0 0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#333"
                }}>
                  3rd
                </div>
                <div style={{ 
                  background: "#CD7F32", 
                  height: 40, 
                  width: 120, 
                  borderRadius: "0 0 8px 8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  fontWeight: 600,
                  color: "#333"
                }}>
                  {finalLeaderboard[2].score} pts
                </div>
              </div>
            )}
          </div>
          
          {/* Full Leaderboard */}
          {finalLeaderboard.length > 3 && (
            <div style={{ marginBottom: 32 }}>
              <h3 style={{ color: "#58100f", fontWeight: 700, marginBottom: 16 }}>Full Leaderboard</h3>
              <div style={{ 
                background: "#f8f9fa", 
                padding: 16, 
                borderRadius: 8, 
                border: "1px solid #e9ecef",
                maxWidth: 300,
                margin: "0 auto"
              }}>
                {finalLeaderboard.slice(3).map((player, index) => (
                  <div key={player.username} style={{ 
                    display: "flex", 
                    justifyContent: "space-between", 
                    padding: "4px 0",
                    borderBottom: index < finalLeaderboard.length - 4 ? "1px solid #dee2e6" : "none"
                  }}>
                    <span style={{ fontWeight: 600 }}>{index + 4}. {player.username}</span>
                    <span style={{ fontWeight: 600, color: "#58100f" }}>{player.score} pts</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
                     {celebrationGif && (
             <div style={{ marginTop: 32, marginBottom: 24 }}>
               <img 
                 src={celebrationGif} 
                 alt="Celebration!" 
                 style={{ 
                   maxWidth: "100%", 
                   maxHeight: 200, 
                   borderRadius: 8,
                   boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
                 }} 
               />
             </div>
           )}
           
           {/* Slack Results for Host */}
           {username === currentHost && (
             <div style={{ 
               marginTop: 32, 
               marginBottom: 24, 
               background: "#f8f9fa", 
               padding: 20, 
               borderRadius: 8, 
               border: "1px solid #e9ecef",
               textAlign: "left"
             }}>
               <h4 style={{ color: "#58100f", fontWeight: 700, marginBottom: 16, textAlign: "center" }}>
                 📋 Copy for Slack
               </h4>
               <div style={{ 
                 background: "#fff", 
                 padding: 16, 
                 borderRadius: 6, 
                 border: "1px solid #dee2e6",
                 fontFamily: "monospace",
                 fontSize: 14,
                 lineHeight: 1.5,
                 color: "#272938",
                 whiteSpace: "pre-wrap",
                 cursor: "text"
               }}>
                 {(() => {
                   const today = new Date().toLocaleDateString('en-US', { 
                     weekday: 'long', 
                     year: 'numeric', 
                     month: 'long', 
                     day: 'numeric' 
                   });
                   
                   let slackText = `🏆 Trivia on ${today} 🏆\n\nThe winners are:\n`;
                   
                   if (finalLeaderboard[0]) {
                     slackText += `🥇 @${finalLeaderboard[0].username} - ${finalLeaderboard[0].score} pts\n`;
                   }
                   if (finalLeaderboard[1]) {
                     slackText += `🥈 @${finalLeaderboard[1].username} - ${finalLeaderboard[1].score} pts\n`;
                   }
                   if (finalLeaderboard[2]) {
                     slackText += `🥉 @${finalLeaderboard[2].username} - ${finalLeaderboard[2].score} pts\n`;
                   }
                   
                   return slackText;
                 })()}
               </div>

             </div>
           )}
           
           <button onClick={handleReturnToLobby} style={{ 
             background: "#58100f", 
             color: "#fff", 
             border: "none", 
             borderRadius: 8, 
             padding: "16px 32px", 
             fontWeight: 700, 
             fontSize: 18, 
             cursor: "pointer",
             boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
             transition: "transform 0.2s"
           }}>
             Return to Lobby
           </button>
        </div>
      )}
    </div>
  );
} 