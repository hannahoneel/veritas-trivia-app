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
  const router = useRouter();
  const searchParams = useSearchParams();
  const username = searchParams.get("username") || "";
  const host = searchParams.get("host") || "";

  useEffect(() => {
    // Notify backend that this player is ready for the first question
    socket.emit("ready_for_question");
    const handleQuestion = (q: GameQuestion) => {
      console.log("Received question:", q);
      setQuestion(q);
      setSelected(null);
      setResult(null);
      setTimer(q.time);
    };
    const handleResult = (data: GameResult) => {
      console.log("Received question_result:", data);
      setResult(data);
      setScores(data.scores);
    };
    socket.on("question", handleQuestion);
    socket.on("question_result", handleResult);
    socket.on("game_over", (data) => {
      setGameOver(true);
      setFinalLeaderboard(data.leaderboard);
    });
    socket.on("game_stopped", () => {
      router.push("/lobby");
    });
    return () => {
      socket.off("question", handleQuestion);
      socket.off("question_result", handleResult);
      socket.off("game_over");
      socket.off("game_stopped");
    };
  }, [socket, router]);

  useEffect(() => {
    if (!question) return;
    setTimer(question.time);
    const interval = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [question]);

  useEffect(() => {
    if (gameOver) {
      setTimeout(() => {
        setShowThanks(true);
        setTimeout(() => {
          socket.disconnect();
          router.push("/lobby");
        }, 4000);
      }, 2000); // Show leaderboard for 2s, then thanks for 4s
    }
  }, [gameOver, router, socket]);

  const handleAnswer = (option: string) => {
    if (!socket || selected) return;
    setSelected(option);
    socket.emit("answer", { answer: option });
  };

  const handleStopGame = () => {
    socket?.emit("stop_game");
  };
  const handleExitGame = () => {
    socket?.emit("exit_game");
    router.push("/lobby");
  };

  return (
    <div style={{ maxWidth: 500, margin: "40px auto", padding: 24, borderRadius: 8, border: "1px solid #eee", background: "#fff", color: "#272938" }}>
      <h1 style={{ color: "#58100f", fontWeight: 800, fontSize: 28, textAlign: "center", marginBottom: 24, letterSpacing: 1 }}>Veritas Trivia App</h1>
      {question && (
        <>
          <h2 style={{ color: "#f44f3f", fontWeight: 700 }}>Question {question.number} / {question.total}</h2>
          <div style={{ margin: "16px 0", color: "#272938" }} dangerouslySetInnerHTML={{ __html: question.question }} />
          <div style={{ marginBottom: 16 }}>
            {question.options.map((opt: string) => (
              <button
                key={opt}
                onClick={() => handleAnswer(opt)}
                disabled={!!selected}
                style={{
                  display: "block",
                  width: "100%",
                  marginBottom: 8,
                  padding: 10,
                  background: selected === opt ? "#f44f3f" : "#f7f7f7",
                  color: selected === opt ? "#fff" : "#272938",
                  border: selected === opt ? "2px solid #f44f3f" : "1px solid #ccc",
                  borderRadius: 4,
                  cursor: selected ? "not-allowed" : "pointer",
                  fontWeight: 600,
                  fontSize: 16
                }}
                dangerouslySetInnerHTML={{ __html: opt }}
              />
            ))}
          </div>
          <div style={{ marginBottom: 16, color: "#272938" }}>
            <strong>Time left:</strong> {timer}s
          </div>
        </>
      )}
      {result && (
        <div style={{ marginTop: 16, color: "#272938" }}>
          <div><strong>Correct Answer:</strong> <span style={{ color: "#f44f3f", fontWeight: 700 }} dangerouslySetInnerHTML={{ __html: result.correct }} /></div>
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
      <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
        {username === host ? (
          <button onClick={handleStopGame} style={{ background: "#58100f", color: "#fff", border: "none", borderRadius: 4, padding: "10px 20px", fontWeight: 700 }}>
            Stop Game
          </button>
        ) : (
          <button onClick={handleExitGame} style={{ background: "#eee", color: "#272938", border: "none", borderRadius: 4, padding: "10px 20px", fontWeight: 700 }}>
            Exit Game
          </button>
        )}
      </div>
      {showThanks && (
        <div style={{ marginTop: 32, textAlign: "center" }}>
          <h2 style={{ color: "#f44f3f", marginBottom: 24 }}>Thank you for playing!</h2>
          <div style={{ color: "#272938" }}>Returning to lobby...</div>
        </div>
      )}
    </div>
  );
} 