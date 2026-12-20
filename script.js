
"use strict";

/* =========================================================
   CHESS2 — COMPLETE GAME ENGINE
   ========================================================= */

const $ = id => document.getElementById(id);

const PIECES = {
  KING:   { symbol: "♔", value: 10000 },
  QUEEN:  { symbol: "♕", value: 950 },
  ROOK:   { symbol: "♖", value: 500 },
  BISHOP: { symbol: "♗", value: 330 },
  KNIGHT: { symbol: "♘", value: 320 },
  TANK:   { symbol: "♜", value: 550 },
  SNIPER: { symbol: "♝", value: 380 },
  CHAIN:  { symbol: "♞", value: 400 },
  DRAGON: { symbol: "🐉", value: 450 },
  JESTER: { symbol: "♟", value: 100 }
};

const PROMOTIONS = [
  "QUEEN", "ROOK", "BISHOP",
  "KNIGHT", "CHAIN", "DRAGON"
];

const AI_LEVELS = [
  { name: "Beginner", rating: 250, depth: 1 },
  { name: "Wannabe", rating: 450, depth: 1 },
  { name: "Intermediate", rating: 750, depth: 2 },
  { name: "Pro", rating: 1500, depth: 2 },
  { name: "Grandmaster", rating: 2500, depth: 3 }
];

let board = [];
let turn = "white";
let selected = null;
let legalMoves = [];
let moveHistory = [];
let gameMode = "pass";
let aiLevel = 0;
let gameOver = false;
let pendingPromotion = null;
let chainContinuation = null;
let lastMove = null;
let playerRating = Number(localStorage.getItem("chess2Rating")) || 1000;
let ratedGameStart = playerRating;

/* =========================================================
   BOARD AND PIECE HELPERS
   ========================================================= */

function makePiece(type, color) {
  return {
    type,
    color,
    sniperCooldown: 0,
    smashCooldown: 0
  };
}

function cloneBoard(source) {
  return source.map(row =>
    row.map(piece => piece ? { ...piece } : null)
  );
}

function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function opponent(color) {
  return color === "white" ? "black" : "white";
}

function getPiece(r, c, source = board) {
  return inside(r, c) ? source[r][c] : null;
}

function makeStartingBoard() {
  const result = Array.from(
    { length: 8 },
    () => Array(8).fill(null)
  );

  const backRank = [
    "TANK", "CHAIN", "SNIPER", "QUEEN",
    "KING", "SNIPER", "DRAGON", "TANK"
  ];

  for (let c = 0; c < 8; c++) {
    result[0][c] = makePiece(backRank[c], "black");
    result[1][c] = makePiece("JESTER", "black");

    result[6][c] = makePiece("JESTER", "white");
    result[7][c] = makePiece(backRank[c], "white");
  }

  return result;
}

function findKing(color, source = board) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = source[r][c];
      if (p && p.color === color && p.type === "KING") {
        return { r, c };
      }
    }
  }
  return null;
}

function piecesOf(color, source = board) {
  const result = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = source[r][c];
      if (p && p.color === color) {
        result.push({ r, c, piece: p });
      }
    }
  }

  return result;
}

/* =========================================================
   MOVE GENERATION
   ========================================================= */

const DIRECTIONS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1]
];

const BISHOP_DIRS = [
  [-1, -1], [-1, 1], [1, -1], [1, 1]
];

const ROOK_DIRS = [
  [-1, 0], [1, 0], [0, -1], [0, 1]
];

const KNIGHT_STEPS = [
  [-2, -1], [-2, 1],
  [-1, -2], [-1, 2],
  [1, -2], [1, 2],
  [2, -1], [2, 1]
];

function addMove(list, r, c, tr, tc, type = "move") {
  if (!inside(tr, tc)) return;

  const target = board[r][c];
  const destination = board[tr][tc];

  if (destination && destination.color === target.color) return;
  if (destination && destination.type === "KING") return;

  list.push({ r, c, tr, tc, type });
}

function slidingMoves(r, c, directions, list) {
  const piece = board[r][c];

  for (const [dr, dc] of directions) {
    let tr = r + dr;
    let tc = c + dc;

    while (inside(tr, tc)) {
      const target = board[tr][tc];

      if (!target) {
        list.push({ r, c, tr, tc, type: "move" });
      } else {
        if (target.color !== piece.color && target.type !== "KING") {
          list.push({ r, c, tr, tc, type: "move" });
        }
        break;
      }

      tr += dr;
      tc += dc;
    }
  }
}

function knightMoves(r, c, list) {
  for (const [dr, dc] of KNIGHT_STEPS) {
    addMove(list, r, c, r + dr, c + dc);
  }
}

function jesterMoves(r, c, list, attacksOnly = false) {
  const piece = board[r][c];
  const forward = piece.color === "white" ? -1 : 1;

  if (!attacksOnly) {
    for (const [dr, dc] of DIRECTIONS) {
      const tr = r + dr * 2;
      const tc = c + dc * 2;

      if (!inside(tr, tc)) continue;

      const mr = r + dr;
      const mc = c + dc;

      if (board[mr][mc] || board[tr][tc]) continue;

      list.push({ r, c, tr, tc, type: "move" });
    }
  }

  for (const dc of [-1, 1]) {
    const tr = r + forward * 2;
    const tc = c + dc * 2;

    if (!inside(tr, tc)) continue;

    const mr = r + forward;
    const mc = c + dc;

    if (!board[mr][mc] && board[tr][tc] &&
        board[tr][tc].color !== piece.color &&
        board[tr][tc].type !== "KING") {
      list.push({ r, c, tr, tc, type: "move" });
    }
  }
}

function normalMovesFor(r, c) {
  const piece = getPiece(r, c);
  if (!piece) return [];

  const list = [];

  switch (piece.type) {
    case "KING":
      for (const [dr, dc] of DIRECTIONS) {
        addMove(list, r, c, r + dr, c + dc);
      }
      break;

    case "QUEEN":
      slidingMoves(r, c, DIRECTIONS, list);
      knightMoves(r, c, list);
      break;

    case "ROOK":
    case "TANK":
      slidingMoves(r, c, ROOK_DIRS, list);
      break;

    case "BISHOP":
    case "SNIPER":
      slidingMoves(r, c, BISHOP_DIRS, list);
      break;

    case "KNIGHT":
    case "CHAIN":
      knightMoves(r, c, list);
      break;

    case "DRAGON":
      slidingMoves(r, c, BISHOP_DIRS, list);
      knightMoves(r, c, list);
      break;

    case "JESTER":
      jesterMoves(r, c, list);
      break;
  }

  return list;
}

/* =========================================================
   SPECIAL ABILITIES
   ========================================================= */

function sniperMoves(r, c) {
  const piece = getPiece(r, c);
  if (!piece || piece.type !== "SNIPER") return [];

  if (piece.sniperCooldown > 0) return [];

  const result = [];

  for (const [dr, dc] of BISHOP_DIRS) {
    for (let distance = 5; distance < 8; distance++) {
      const tr = r + dr * distance;
      const tc = c + dc * distance;

      if (!inside(tr, tc)) continue;

      const target = board[tr][tc];

      if (target && target.color !== piece.color &&
          target.type !== "KING") {
        result.push({
          r, c, tr, tc,
          type: "sniper"
        });
      }
    }
  }

  return result;
}

function tankCanSmash(r, c) {
  const piece = getPiece(r, c);

  if (!piece || piece.type !== "TANK") return false;
  if (piece.color !== turn) return false;
  if (piece.smashCooldown > 0) return false;

  return piecesOf(opponent(piece.color)).some(({ r: pr, c: pc, piece: p }) => {
    return Math.max(Math.abs(pr - r), Math.abs(pc - c)) === 1 &&
      p.type !== "KING";
  });
}

function getSmashTargets(r, c, color, source = board) {
  const targets = [];

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;

      const tr = r + dr;
      const tc = c + dc;

      if (!inside(tr, tc)) continue;

      const target = source[tr][tc];

      if (target && target.color !== color &&
          target.type !== "KING") {
        targets.push({ r: tr, c: tc });
      }
    }
  }

  return targets;
}

function performSmash(r, c) {
  if (gameOver || !tankCanSmash(r, c)) return;

  const piece = board[r][c];
  const targets = getSmashTargets(r, c, piece.color);

  if (!targets.length) return;

  const old = cloneBoard(board);

  for (const target of targets) {
    board[target.r][target.c] = null;
  }

  piece.smashCooldown = 5;

  if (isInCheck(piece.color, board)) {
    board = old;
    showMessage("SMASH unavailable", "That action would leave your King in check.");
    return;
  }

  finishTurn(piece.color, "SMASH destroyed " + targets.length + " enemy piece(s)");
}

/* =========================================================
   CHECK AND LEGAL MOVE TESTING
   ========================================================= */

function isSquareAttacked(r, c, byColor, source = board) {
  const original = board;
  board = source;

  try {
    for (let pr = 0; pr < 8; pr++) {
      for (let pc = 0; pc < 8; pc++) {
        const piece = board[pr][pc];

        if (!piece || piece.color !== byColor) continue;

        if (piece.type === "JESTER") {
          const forward = byColor === "white" ? -1 : 1;

          for (const dc of [-1, 1]) {
            const tr = pr + forward * 2;
            const tc = pc + dc * 2;

            if (tr === r && tc === c &&
                inside(tr, tc) &&
                !board[pr + forward][pc + dc]) {
              return true;
            }
          }
          continue;
        }

        const moves = normalMovesFor(pr, pc);

        if (moves.some(m => m.tr === r && m.tc === c)) {
          return true;
        }

        if (piece.type === "SNIPER" && piece.sniperCooldown === 0) {
          const special = sniperMoves(pr, pc);
          if (special.some(m => m.tr === r && m.tc === c)) {
            return true;
          }
        }
      }
    }

    return false;
  } finally {
    board = original;
  }
}

function isInCheck(color, source = board) {
  const king = findKing(color, source);

  if (!king) return false;

  return isSquareAttacked(
    king.r,
    king.c,
    opponent(color),
    source
  );
}

function applyMoveToBoard(source, move) {
  const next = cloneBoard(source);
  const piece = next[move.r][move.c];

  if (!piece) return next;

  next[move.tr][move.tc] = piece;
  next[move.r][move.c] = null;

  if (move.type === "sniper") {
    piece.sniperCooldown = 3;
  }

  return next;
}

function allPseudoMoves(color, source = board) {
  const original = board;
  board = source;

  const moves = [];

  try {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];

        if (!piece || piece.color !== color) continue;

        moves.push(...normalMovesFor(r, c));

        if (piece.type === "SNIPER") {
          moves.push(...sniperMoves(r, c));
        }
      }
    }
  } finally {
    board = original;
  }

  return moves;
}

function legalMovesFor(color, source = board) {
  const original = board;
  board = source;

  try {
    const pseudo = allPseudoMoves(color, source);

    return pseudo.filter(move => {
      const next = applyMoveToBoard(source, move);
      return !isInCheck(color, next);
    });
  } finally {
    board = original;
  }
}

/* =========================================================
   ROYAL SUCCESSION
   ========================================================= */

function royalSuccession(color) {
  const king = findKing(color);

  if (!king) return false;

  const candidates = piecesOf(color).filter(item =>
    item.piece.type !== "KING"
  );

  if (!candidates.length) {
    endGame(opponent(color), color + " has no pieces left to succeed the King.");
    return false;
  }

  const jesters = candidates.filter(item =>
    item.piece.type === "JESTER"
  );

  const pool = jesters.length ? jesters : candidates;

  const distance = item =>
    Math.max(
      Math.abs(item.r - king.r),
      Math.abs(item.c - king.c)
    );

  const nearestDistance = Math.min(...pool.map(distance));
  const nearest = pool.filter(item => distance(item) === nearestDistance);

  const chosen = nearest[Math.floor(Math.random() * nearest.length)];

  board[king.r][king.c] = null;

  chosen.piece.type = "KING";
  chosen.piece.sniperCooldown = 0;
  chosen.piece.smashCooldown = 0;

  showMessage(
    "ROYAL SUCCESSION",
    "A new King has risen to protect " + color + "!"
  );

  return true;
}

/* =========================================================
   TURN MANAGEMENT
   ========================================================= */

function decrementCooldowns(color) {
  for (const item of piecesOf(color)) {
    if (item.piece.sniperCooldown > 0) {
      item.piece.sniperCooldown--;
    }

    if (item.piece.smashCooldown > 0) {
      item.piece.smashCooldown--;
    }
  }
}

function finishTurn(mover, description) {
  decrementCooldowns(mover);

  moveHistory.push({
    color: mover,
    text: description
  });

  lastMove = null;
  selected = null;
  legalMoves = [];
  chainContinuation = null;

  const next = opponent(mover);

  if (!piecesOf(next).length) {
    endGame(mover, "Total Annihilation!");
    return;
  }

  turn = next;

  if (isInCheck(turn)) {
    const replies = legalMovesFor(turn);

    if (!replies.length) {
      royalSuccession(turn);

      if (gameOver) return;

      if (isInCheck(turn)) {
        const afterSuccession = legalMovesFor(turn);

        if (!afterSuccession.length) {
          endGame(opponent(turn), "The new King could not be protected.");
          return;
        }
      }
    }
  }

  if (!piecesOf(turn).length) {
    endGame(mover, "Total Annihilation!");
    return;
  }

  render();

  if (gameMode === "ai" && turn === "black" && !gameOver) {
    setTimeout(makeAIMove, 350);
  }
}

/* =========================================================
   PLAYING MOVES
   ========================================================= */

function performMove(move) {
  if (gameOver || pendingPromotion) return;

  const piece = board[move.r][move.c];

  if (!piece || piece.color !== turn) return;

  const target = board[move.tr][move.tc];
  const capturedType = target ? target.type : null;

  board[move.tr][move.tc] = piece;
  board[move.r][move.c] = null;

  if (move.type === "sniper") {
    piece.sniperCooldown = 3;
  }

  lastMove = move;

  if (piece.type === "JESTER" &&
      (move.tr === 0 || move.tr === 7)) {
    pendingPromotion = {
      r: move.tr,
      c: move.tc,
      color: piece.color
    };

    showPromotion();
    return;
  }

  const description =
    piece.type + " " +
    String.fromCharCode(97 + move.c) + (8 - move.r) +
    " to " +
    String.fromCharCode(97 + move.tc) + (8 - move.tr) +
    (capturedType ? " captures " + capturedType : "");

  if (piece.type === "CHAIN" && target) {
    const extraCaptures = normalMovesFor(move.tr, move.tc)
      .filter(m => {
        const p = board[m.tr][m.tc];
        return p && p.color !== piece.color &&
          p.type !== "KING" &&
          !isInCheckAfterMove(m);
      });

    if (extraCaptures.length) {
      chainContinuation = {
        r: move.tr,
        c: move.tc,
        moves: extraCaptures
      };

      moveHistory.push({ color: turn, text: description });
      selected = { r: move.tr, c: move.tc };
      legalMoves = extraCaptures;
      render();
      showMessage(
        "CHAIN CAPTURE",
        "Your Chain Knight can capture again. Choose another highlighted enemy piece."
      );
      return;
    }
  }

  finishTurn(piece.color, description);
}

function isInCheckAfterMove(move) {
  const next = applyMoveToBoard(board, move);
  return isInCheck(turn, next);
}

/* =========================================================
   PROMOTION
   ========================================================= */

function showPromotion() {
  const modal = $("promotionModal");
  const choices = $("promotionChoices");

  choices.innerHTML = "";

  for (const type of PROMOTIONS) {
    const button = document.createElement("button");
    button.textContent = PIECES[type].symbol + " " + type;

    button.addEventListener("click", () => {
      promote(type);
    });

    choices.appendChild(button);
  }

  modal.classList.remove("hidden");
}

function promote(type) {
  if (!pendingPromotion || !PROMOTIONS.includes(type)) return;

  const { r, c, color } = pendingPromotion;
  board[r][c].type = type;

  pendingPromotion = null;
  $("promotionModal").classList.add("hidden");

  finishTurn(color, "Jester promoted to " + type);
}

/* =========================================================
   BOARD DISPLAY
   ========================================================= */

function render() {
  const container = $("board");
  if (!container) return;

  container.innerHTML = "";

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const square = document.createElement("button");
      square.className =
        "square " + ((r + c) % 2 === 0 ? "light" : "dark");

      square.dataset.row = r;
      square.dataset.col = c;

      const piece = board[r][c];

      if (piece) {
        const symbol = document.createElement("span");
        symbol.className =
          "piece " +
          (piece.color === "white" ? "white-piece" : "black-piece");

        symbol.textContent = PIECES[piece.type].symbol;
        square.appendChild(symbol);
      }

      if (selected && selected.r === r && selected.c === c) {
        square.classList.add("selected");
      }

      if (legalMoves.some(m => m.tr === r && m.tc === c)) {
        square.classList.add("legal");
      }

      const king = findKing(turn);
      if (king && king.r === r && king.c === c && isInCheck(turn)) {
        square.classList.add("in-check");
      }

      square.addEventListener("click", () => onSquareClick(r, c));

      container.appendChild(square);
    }
  }

  $("turnLabel").textContent =
    turn.charAt(0).toUpperCase() + turn.slice(1) + "'s turn";

  $("statusText").textContent =
    isInCheck(turn) ? "King is in check!" : "Game in progress";

  $("selectedText").textContent = selected
    ? board[selected.r][selected.c].type
    : "Select a piece";

  renderAbilities();
  renderHistory();
}

function renderAbilities() {
  const container = $("abilityButtons");
  container.innerHTML = "";

  if (!selected) return;

  const piece = board[selected.r][selected.c];
  if (!piece) return;

  if (piece.type === "TANK") {
    const button = document.createElement("button");
    button.className = "ability-button";
    button.textContent = piece.smashCooldown
      ? "SMASH — " + piece.smashCooldown + " moves left"
      : "SMASH";

    button.disabled = !tankCanSmash(selected.r, selected.c);

    button.addEventListener("click", () => {
      performSmash(selected.r, selected.c);
    });

    container.appendChild(button);
  }

  if (piece.type === "SNIPER") {
    const button = document.createElement("button");
    button.className = "ability-button";
    button.textContent = piece.sniperCooldown
      ? "TELEPORT — " + piece.sniperCooldown + " moves left"
      : "TELEPORT ATTACK";

    button.disabled = sniperMoves(selected.r, selected.c).length === 0;

    button.addEventListener("click", () => {
      legalMoves = sniperMoves(selected.r, selected.c)
        .filter(m => !isInCheckAfterMove(m));
      render();
    });

    container.appendChild(button);
  }
}

function renderHistory() {
  const history = $("moveHistory");

  if (!moveHistory.length) {
    history.textContent = "No moves yet.";
    return;
  }

  history.innerHTML = "";

  moveHistory.forEach((move, index) => {
    const line = document.createElement("div");
    line.textContent =
      (index + 1) + ". " +
      move.color.toUpperCase() + ": " + move.text;

    history.appendChild(line);
  });

  history.scrollTop = history.scrollHeight;
}

/* =========================================================
   CLICK HANDLING
   ========================================================= */

function onSquareClick(r, c) {
  if (gameOver || pendingPromotion) return;
  if (gameMode === "ai" && turn === "black") return;

  const piece = board[r][c];

  const chosenMove = legalMoves.find(m =>
    m.tr === r && m.tc === c
  );

  if (selected && chosenMove) {
    performMove(chosenMove);
    return;
  }

  if (piece && piece.color === turn) {
    selected = { r, c };

    if (chainContinuation &&
        (chainContinuation.r !== r || chainContinuation.c !== c)) {
      selected = {
        r: chainContinuation.r,
        c: chainContinuation.c
      };
    }

    legalMoves = chainContinuation
      ? chainContinuation.moves
      : legalMovesFor(turn).filter(m => m.r === r && m.c === c);

    render();
    return;
  }

  if (!chainContinuation) {
    selected = null;
    legalMoves = [];
    render();
  }
}

/* =========================================================
   AI
   ========================================================= */

function evaluateBoard(source, color) {
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = source[r][c];
      if (!piece) continue;

      let value = PIECES[piece.type].value;

      if (piece.type === "TANK" && piece.smashCooldown === 0) {
        value += 35;
      }

      if (piece.type === "SNIPER" && piece.sniperCooldown === 0) {
        value += 25;
      }

      if (piece.type === "JESTER") {
        value += (piece.color === "white" ? 6 - r : r - 1) * 8;
      }

      score += piece.color === color ? value : -value;
    }
  }

  return score;
}

function minimax(source, depth, alpha, beta, color, maximizing) {
  if (depth <= 0) {
    return evaluateBoard(source, color);
  }

  const movingColor = maximizing ? color : opponent(color);
  const moves = legalMovesFor(movingColor, source);

  if (!moves.length) {
    return evaluateBoard(source, color);
  }

  if (maximizing) {
    let best = -Infinity;

    for (const move of moves) {
      const next = applyMoveToBoard(source, move);
      const score = minimax(next, depth - 1, alpha, beta, color, false);

      best = Math.max(best, score);
      alpha = Math.max(alpha, best);

      if (beta <= alpha) break;
    }

    return best;
  }

  let best = Infinity;

  for (const move of moves) {
    const next = applyMoveToBoard(source, move);
    const score = minimax(next, depth - 1, alpha, beta, color, true);

    best = Math.min(best, score);
    beta = Math.min(beta, best);

    if (beta <= alpha) break;
  }

  return best;
}

function chooseAIMove() {
  const moves = legalMovesFor("black");

  if (!moves.length) return null;

  const depth = AI_LEVELS[aiLevel].depth;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of moves) {
    const next = applyMoveToBoard(board, move);

    const score = minimax(
      next,
      depth - 1,
      -Infinity,
      Infinity,
      "black",
      false
    );

    const noise = aiLevel === 0
      ? Math.random() * 400
      : aiLevel === 1
        ? Math.random() * 220
        : aiLevel === 2
          ? Math.random() * 100
          : aiLevel === 3
            ? Math.random() * 35
            : Math.random() * 8;

    const finalScore = score + noise;

    if (finalScore > bestScore) {
      bestScore = finalScore;
      bestMoves = [move];
    } else if (finalScore === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function makeAIMove() {
  if (gameOver || turn !== "black") return;

  const move = chooseAIMove();

  if (!move) {
    if (isInCheck("black")) {
      royalSuccession("black");
    } else {
      showMessage(
        "No legal moves",
        "The AI has no legal move. The game remains unfinished under the current no-stalemate rule."
      );
    }
    render();
    return;
  }

  performMove(move);
}

/* =========================================================
   GAME END AND MESSAGES
   ========================================================= */

function endGame(winner, reason) {
  gameOver = true;

  if (gameMode === "ai") {
    updateRating(winner === "white" ? 1 : 0);
  }

  showMessage(
    winner.toUpperCase() + " WINS!",
    reason
  );

  render();
}

function showMessage(title, message) {
  $("messageTitle").textContent = title;
  $("messageBody").textContent = message;
  $("messageModal").classList.remove("hidden");
}

function updateRating(result) {
  const opponentRating = AI_LEVELS[aiLevel].rating;
  const expected = 1 / (
    1 + Math.pow(10, (opponentRating - playerRating) / 400)
  );

  const k = 32;
  playerRating = Math.max(
    100,
    Math.round(playerRating + k * (result - expected))
  );

  localStorage.setItem("chess2Rating", playerRating);
}

/* =========================================================
   GAME START AND RESET
   ========================================================= */

function startGame(mode, level = 0) {
  gameMode = mode;
  aiLevel = level;

  board = makeStartingBoard();
  turn = "white";
  selected = null;
  legalMoves = [];
  moveHistory = [];
  gameOver = false;
  pendingPromotion = null;
  chainContinuation = null;
  lastMove = null;
  ratedGameStart = playerRating;

  $("promotionModal").classList.add("hidden");
  $("messageModal").classList.add("hidden");

  showScreen("gameScreen");
  render();
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });

  $(id).classList.remove("hidden");
}

function resetGame() {
  startGame(gameMode, aiLevel);
}

/* =========================================================
   MENU BUTTONS
   ========================================================= */

$("passPlayButton").addEventListener("click", () => {
  startGame("pass");
});

$("aiButton").addEventListener("click", () => {
  showScreen("difficultyScreen");
});

$("backButton").addEventListener("click", () => {
  showScreen("homeScreen");
});

document.querySelectorAll(".difficulty").forEach(button => {
  button.addEventListener("click", () => {
    startGame("ai", Number(button.dataset.level));
  });
});

$("homeButton").addEventListener("click", () => {
  if (!gameOver && $("gameScreen").classList.contains("hidden") === false) {
    showMessage(
      "Leave game?",
      "Use the Menu button inside the game to return to the main menu."
    );
    return;
  }

  showScreen("homeScreen");
});

$("leaveGameButton").addEventListener("click", () => {
  showScreen("homeScreen");
});

$("newGameButton").addEventListener("click", resetGame);

$("rulesButton").addEventListener("click", () => {
  showScreen("rulesScreen");
});

$("rulesBackButton").addEventListener("click", () => {
  showScreen("homeScreen");
});

$("messageClose").addEventListener("click", () => {
  $("messageModal").classList.add("hidden");
});

/* =========================================================
   INITIAL DISPLAY
   ========================================================= */

showScreen("homeScreen");
console.log("Chess2 game engine loaded.");

