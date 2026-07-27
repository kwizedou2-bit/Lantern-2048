import { useState, useEffect, useCallback, useRef } from "react";

const SIZE = 4;

const TILE_COLORS = {
  2: { bg: "#2a2438", text: "#f4e8d8" },
  4: { bg: "#3d2b4f", text: "#f4e8d8" },
  8: { bg: "#7a3b5e", text: "#fff5e8" },
  16: { bg: "#a8425c", text: "#fff5e8" },
  32: { bg: "#c94f4f", text: "#fff5e8" },
  64: { bg: "#e0693f", text: "#fff5e8" },
  128: { bg: "#e8934a", text: "#2a2438" },
  256: { bg: "#eeb04f", text: "#2a2438" },
  512: { bg: "#f0c95a", text: "#2a2438" },
  1024: { bg: "#f2df6b", text: "#2a2438" },
  2048: { bg: "#fdf2a3", text: "#2a2438" },
};

function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function getEmptyCells(board) {
  const cells = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) if (board[r][c] === 0) cells.push([r, c]);
  return cells;
}

function addRandomTile(board) {
  const empty = getEmptyCells(board);
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = board.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function boardsEqual(a, b) {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) if (a[r][c] !== b[r][c]) return false;
  return true;
}

// Slide + merge a single row to the left, return { row, gained }
function slideRowLeft(row) {
  const filtered = row.filter((v) => v !== 0);
  const result = [];
  let gained = 0;
  for (let i = 0; i < filtered.length; i++) {
    if (filtered[i] === filtered[i + 1]) {
      const merged = filtered[i] * 2;
      result.push(merged);
      gained += merged;
      i++;
    } else {
      result.push(filtered[i]);
    }
  }
  while (result.length < SIZE) result.push(0);
  return { row: result, gained };
}

function rotateBoardCW(board) {
  const next = emptyBoard();
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) next[c][SIZE - 1 - r] = board[r][c];
  return next;
}

// direction: 'left' | 'right' | 'up' | 'down'
function move(board, direction) {
  let working = cloneBoard(board);
  let rotations = 0;
  if (direction === "up") rotations = 3;
  else if (direction === "right") rotations = 2;
  else if (direction === "down") rotations = 1;

  for (let i = 0; i < rotations; i++) working = rotateBoardCW(working);

  let totalGained = 0;
  const movedRows = working.map((row) => {
    const { row: newRow, gained } = slideRowLeft(row);
    totalGained += gained;
    return newRow;
  });

  let result = movedRows;
  const backRotations = (4 - rotations) % 4;
  for (let i = 0; i < backRotations; i++) result = rotateBoardCW(result);

  return { board: result, gained: totalGained };
}

function canMove(board) {
  if (getEmptyCells(board).length > 0) return true;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r][c];
      if (c + 1 < SIZE && board[r][c + 1] === v) return true;
      if (r + 1 < SIZE && board[r + 1][c] === v) return true;
    }
  }
  return false;
}

function hasWon(board) {
  return board.some((row) => row.some((v) => v >= 2048));
}

export default function Lantern2048() {
  const [board, setBoard] = useState(() => {
    let b = emptyBoard();
    b = addRandomTile(b);
    b = addRandomTile(b);
    return b;
  });
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing"); // playing | won | lost
  const [wonDismissed, setWonDismissed] = useState(false);
  const touchStart = useRef(null);

  const handleMove = useCallback(
    (direction) => {
      if (status === "lost") return;
      setBoard((prevBoard) => {
        const { board: newBoard, gained } = move(prevBoard, direction);
        if (boardsEqual(prevBoard, newBoard)) return prevBoard;

        const withTile = addRandomTile(newBoard);

        setScore((s) => {
          const ns = s + gained;
          setBest((b) => Math.max(b, ns));
          return ns;
        });

        if (hasWon(withTile) && status === "playing") {
          setStatus("won");
        } else if (!canMove(withTile)) {
          setStatus("lost");
        }

        return withTile;
      });
    },
    [status]
  );

  useEffect(() => {
    const onKey = (e) => {
      const map = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
        a: "left",
        d: "right",
        w: "up",
        s: "down",
      };
      if (map[e.key]) {
        e.preventDefault();
        handleMove(map[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleMove]);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 24;
    if (Math.max(absX, absY) < threshold) return;
    if (absX > absY) {
      handleMove(dx > 0 ? "right" : "left");
    } else {
      handleMove(dy > 0 ? "down" : "up");
    }
    touchStart.current = null;
  };

  const restart = () => {
    let b = emptyBoard();
    b = addRandomTile(b);
    b = addRandomTile(b);
    setBoard(b);
    setScore(0);
    setStatus("playing");
    setWonDismissed(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #171320 0%, #1f1a2b 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "28px 16px 40px",
        fontFamily:
          "'Segoe UI', system-ui, -apple-system, sans-serif",
        color: "#f4e8d8",
        touchAction: "none",
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginBottom: 18,
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: "'Georgia', serif",
                fontWeight: 700,
                fontSize: 34,
                letterSpacing: 0.5,
                color: "#fdf2a3",
                textShadow: "0 0 18px rgba(253,242,163,0.35)",
              }}
            >
              Lantern 2048
            </h1>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: 13,
                color: "#a99bb8",
              }}
            >
              Swipe or use arrow keys — light the 2048 lantern.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          <ScoreBox label="Score" value={score} />
          <ScoreBox label="Best" value={best} />
          <button
            onClick={restart}
            style={{
              marginLeft: "auto",
              background: "#e0693f",
              color: "#fff5e8",
              border: "none",
              borderRadius: 10,
              padding: "0 18px",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            New game
          </button>
        </div>

        <div
          style={{
            position: "relative",
            background: "#241d33",
            borderRadius: 16,
            padding: 10,
            boxShadow:
              "inset 0 0 0 1px rgba(253,242,163,0.08), 0 20px 40px rgba(0,0,0,0.35)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${SIZE}, 1fr)`,
              gap: 10,
            }}
          >
            {board.flatMap((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  style={{
                    aspectRatio: "1 / 1",
                    borderRadius: 10,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: val >= 1024 ? 22 : val >= 128 ? 26 : 30,
                    fontWeight: 700,
                    fontFamily: "'Georgia', serif",
                    background: val ? TILE_COLORS[val]?.bg ?? "#fdf2a3" : "rgba(253,242,163,0.05)",
                    color: val ? TILE_COLORS[val]?.text ?? "#2a2438" : "transparent",
                    transition: "background 120ms ease",
                    boxShadow: val
                      ? "0 4px 10px rgba(0,0,0,0.25)"
                      : "inset 0 0 0 1px rgba(253,242,163,0.04)",
                  }}
                >
                  {val || ""}
                </div>
              ))
            )}
          </div>

          {status !== "playing" && (status !== "won" || !wonDismissed) && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(23,19,32,0.88)",
                borderRadius: 16,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
              }}
            >
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  fontFamily: "'Georgia', serif",
                  color: status === "won" ? "#fdf2a3" : "#e0693f",
                }}
              >
                {status === "won" ? "The lantern glows! 🏮" : "No more moves"}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {status === "won" && (
                  <button
                    onClick={() => setWonDismissed(true)}
                    style={{
                      background: "transparent",
                      border: "1px solid #a99bb8",
                      color: "#f4e8d8",
                      borderRadius: 10,
                      padding: "8px 16px",
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    Keep playing
                  </button>
                )}
                <button
                  onClick={restart}
                  style={{
                    background: "#e0693f",
                    border: "none",
                    color: "#fff5e8",
                    borderRadius: 10,
                    padding: "8px 16px",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Try again
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 18, display: "flex", justifyContent: "center" }}>
          <DPad onMove={handleMove} />
        </div>
      </div>
    </div>
  );
}

function ScoreBox({ label, value }) {
  return (
    <div
      style={{
        background: "#241d33",
        borderRadius: 10,
        padding: "8px 16px",
        minWidth: 76,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 11, color: "#a99bb8", letterSpacing: 1 }}>
        {label.toUpperCase()}
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color: "#fdf2a3" }}>
        {value}
      </div>
    </div>
  );
}

function DPad({ onMove }) {
  const btn = {
    width: 52,
    height: 52,
    borderRadius: 10,
    border: "none",
    background: "#2a2438",
    color: "#f4e8d8",
    fontSize: 20,
    cursor: "pointer",
  };
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, 52px)",
        gridTemplateRows: "repeat(3, 52px)",
        gap: 6,
      }}
    >
      <div />
      <button style={btn} onClick={() => onMove("up")} aria-label="Up">
        ↑
      </button>
      <div />
      <button style={btn} onClick={() => onMove("left")} aria-label="Left">
        ←
      </button>
      <div />
      <button style={btn} onClick={() => onMove("right")} aria-label="Right">
        →
      </button>
      <div />
      <button style={btn} onClick={() => onMove("down")} aria-label="Down">
        ↓
      </button>
      <div />
    </div>
  );
}
