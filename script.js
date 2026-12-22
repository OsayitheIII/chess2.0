"use strict";
// SUPABASE CONNECTION
/* ================= SUPABASE CONNECTION ================= */

const SUPABASE_URL = "https://ejnpfsgvrymmgpzgjlnu.supabase.co";

// Put your existing Supabase publishable key here.
const SUPABASE_KEY = "sb_publishable_thjkBTqQbWJg4AkARb7H1g_s_GmwvlL";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
/* =========================================================
   CHESS2 — COMPLETE INTEGRATED GAME SCRIPT
   Royal Succession + Midgame and Endgame Puzzles
   Pass and Play Timer
   Procedural Puzzle Generator
   ========================================================= */

const boardElement = document.getElementById("board");
const homeScreen = document.getElementById("homeScreen");
const difficultyScreen = document.getElementById("difficultyScreen");
const gameScreen = document.getElementById("gameScreen");
const rulesScreen = document.getElementById("rulesScreen");

const passPlayButton = document.getElementById("passPlayButton");
const aiButton = document.getElementById("aiButton");
const backButton = document.getElementById("backButton");
const leaveGameButton = document.getElementById("leaveGameButton");
const newGameButton = document.getElementById("newGameButton");
const homeButton = document.getElementById("homeButton");
const rulesButton = document.getElementById("rulesButton");
const rulesBackButton = document.getElementById("rulesBackButton");

const turnLabel = document.getElementById("turnLabel");
const blackLabel = document.getElementById("blackLabel");
const whiteLabel = document.getElementById("whiteLabel");
const statusText = document.getElementById("statusText");
const selectedText = document.getElementById("selectedText");
const abilityButtons = document.getElementById("abilityButtons");
const moveHistory = document.getElementById("moveHistory");

const promotionModal = document.getElementById("promotionModal");
const promotionChoices = document.getElementById("promotionChoices");

const messageModal = document.getElementById("messageModal");
const messageTitle = document.getElementById("messageTitle");
const messageBody = document.getElementById("messageBody");
const messageClose = document.getElementById("messageClose");

/* -------------------- SETTINGS -------------------- */

const DIFFICULTIES = [
    { name: "Beginner", rating: 250, depth: 1, randomness: 100 },
    { name: "Wannabe", rating: 450, depth: 1, randomness: 55 },
    { name: "Intermediate", rating: 750, depth: 2, randomness: 25 },
    { name: "Pro", rating: 1500, depth: 2, randomness: 8 },
    { name: "Grandmaster", rating: 2500, depth: 3, randomness: 2 }
];

const PROMOTION_TYPES = [
    "QUEEN", "ROOK", "BISHOP", "KNIGHT", "CHAIN", "DRAGON"
];

const PIECE_NAMES = {
    KING: "King",
    QUEEN: "Modified Queen",
    ROOK: "Rook",
    BISHOP: "Bishop",
    KNIGHT: "Knight",
    CHAIN: "Chain Knight",
    DRAGON: "Dragon",
    SNIPER: "Sniper",
    TANK: "Tank",
    PAWN: "Pawn"
};

const SYMBOLS = {
    w: {
        KING: "♔", QUEEN: "♕", ROOK: "♖",
        BISHOP: "♗", KNIGHT: "♘", CHAIN: "♘",
        DRAGON: "♞", SNIPER: "♗", TANK: "♖", PAWN: "♙"
    },
    b: {
        KING: "♚", QUEEN: "♛", ROOK: "♜",
        BISHOP: "♝", KNIGHT: "♞", CHAIN: "♞",
        DRAGON: "♘", SNIPER: "♝", TANK: "♜", PAWN: "♟"
    }
};

const VALUES = {
    KING: 10000,
    QUEEN: 950,
    ROOK: 500,
    BISHOP: 330,
    KNIGHT: 320,
    CHAIN: 390,
    DRAGON: 520,
    SNIPER: 450,
    TANK: 500,
    PAWN: 100
};

let board = [];
let currentTurn = "w";
let selectedSquare = null;
let legalMoves = [];
let gameMode = "pass";
let aiDifficulty = DIFFICULTIES[0];
let gameOver = false;
let pendingPromotion = null;
let chainContinuation = null;
let history = [];
let playerRating = 1000;
let aiThinking = false;
let lastMove = null;

/* -------------------- TIMER VARIABLES -------------------- */

let passPlayTimerChoice = false;
let passPlayTimerEnabled = false;
let clockSeconds = { w: 300, b: 300 };
let clockInterval = null;
let clockLastTick = 0;

/* -------------------- BASIC HELPERS -------------------- */

function opponent(color) {
    return color === "w" ? "b" : "w";
}

function inside(row, col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function cloneBoard(source) {
    return source.map(piece => piece ? { ...piece } : null);
}

function pieceAt(source, row, col) {
    if (!inside(row, col)) return null;
    return source[row * 8 + col];
}

function squareName(row, col) {
    return "abcdefgh"[col] + (8 - row);
}

function makePiece(type, color) {
    return {
        type,
        color,
        cooldown: 0,
        id: Math.random().toString(36).slice(2)
    };
}

function getKing(source, color) {
    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (piece && piece.color === color && piece.type === "KING") {
            return i;
        }
    }

    return -1;
}

function countPieces(source, color) {
    return source.filter(
        piece => piece && piece.color === color
    ).length;
}

function showMessage(title, body) {
    if (!messageModal) {
        alert(title + "\n\n" + body);
        return;
    }

    messageTitle.textContent = title;
    messageBody.textContent = body;
    messageModal.classList.remove("hidden");
    messageModal.style.display = "flex";
}

function hideMessage() {
    if (!messageModal) return;

    messageModal.classList.add("hidden");
    messageModal.style.display = "none";
}

/* -------------------- TIMER SYSTEM -------------------- */

function stopClock() {
    if (clockInterval !== null) {
        clearInterval(clockInterval);
        clockInterval = null;
    }
}

function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

const clockDisplay = document.createElement("div");

clockDisplay.id = "chessTimerDisplay";

clockDisplay.style.cssText = `
    display:none;
    justify-content:center;
    align-items:center;
    gap:20px;
    flex-wrap:wrap;
    padding:10px;
    margin:8px auto;
    border-radius:10px;
    background:#262421;
    color:white;
    font-size:18px;
    font-weight:bold;
    width:fit-content;
`;

clockDisplay.innerHTML = `
    <span id="whiteClock">White 5:00</span>
    <span id="blackClock">Black 5:00</span>
`;

if (gameScreen) {
    gameScreen.appendChild(clockDisplay);
}

function updateClockUI() {
    const white = document.getElementById("whiteClock");
    const black = document.getElementById("blackClock");

    if (!white || !black) return;

    white.textContent = `White ${formatClock(clockSeconds.w)}`;
    black.textContent = `Black ${formatClock(clockSeconds.b)}`;

    white.style.color = currentTurn === "w" ? "#9bc66a" : "white";
    black.style.color = currentTurn === "b" ? "#9bc66a" : "white";
}

function startClock() {
    stopClock();

    if (
        gameMode !== "pass" ||
        !passPlayTimerEnabled ||
        gameOver
    ) {
        clockDisplay.style.display = "none";
        return;
    }

    clockDisplay.style.display = "flex";
    clockLastTick = Date.now();
    updateClockUI();

    clockInterval = setInterval(() => {
        if (
            gameOver ||
            gameMode !== "pass" ||
            !passPlayTimerEnabled
        ) {
            stopClock();
            return;
        }

        const now = Date.now();
        const elapsed = (now - clockLastTick) / 1000;
        clockLastTick = now;

        clockSeconds[currentTurn] = Math.max(
            0,
            clockSeconds[currentTurn] - elapsed
        );

        updateClockUI();

        if (clockSeconds[currentTurn] <= 0) {
            const loser = currentTurn;
            stopClock();

            endGame(
                opponent(loser),
                `${loser === "w" ? "White" : "Black"} ran out of time.`
            );
        }
    }, 250);
}

/* -------------------- PASS AND PLAY SETUP MENU -------------------- */

const passPlaySetup = document.createElement("div");

passPlaySetup.style.cssText = `
    display:none;
    position:fixed;
    inset:0;
    z-index:10000;
    background:rgba(0,0,0,0.85);
    align-items:center;
    justify-content:center;
    padding:20px;
`;

passPlaySetup.innerHTML = `
    <div style="
        background:#302e2b;
        color:white;
        padding:25px;
        border-radius:15px;
        width:min(100%,350px);
        text-align:center;
        display:flex;
        flex-direction:column;
        gap:15px;
        box-shadow:0 8px 30px rgba(0,0,0,0.4);
    ">
        <h2>Pass and Play</h2>
        <p>Would you like a timer?</p>

        <button id="fiveMinuteChoice">5-minute timer</button>
        <button id="noTimerChoice">No timer</button>
        <button id="cancelTimerChoice">Back</button>
    </div>
`;

document.body.appendChild(passPlaySetup);

document.getElementById("fiveMinuteChoice")
    .addEventListener("click", () => {
        passPlayTimerChoice = true;
        passPlaySetup.style.display = "none";
        startGame("pass");
    });

document.getElementById("noTimerChoice")
    .addEventListener("click", () => {
        passPlayTimerChoice = false;
        passPlaySetup.style.display = "none";
        startGame("pass");
    });

document.getElementById("cancelTimerChoice")
    .addEventListener("click", () => {
        passPlaySetup.style.display = "none";
    });

/* -------------------- STARTING POSITION -------------------- */

function createStartingBoard() {
    const result = Array(64).fill(null);

    const backRank = [
        "TANK", "CHAIN", "SNIPER", "QUEEN",
        "KING", "SNIPER", "DRAGON", "TANK"
    ];

    for (let col = 0; col < 8; col++) {
        result[col] = makePiece(backRank[col], "b");
        result[8 + col] = makePiece("PAWN", "b");
        result[48 + col] = makePiece("PAWN", "w");
        result[56 + col] = makePiece(backRank[col], "w");
    }

    return result;
}

/* -------------------- MOVEMENT DIRECTIONS -------------------- */

const ROOK_DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
const BISHOP_DIRS = [[1,1],[1,-1],[-1,1],[-1,-1]];

const KNIGHT_DIRS = [
    [2,1],[2,-1],[-2,1],[-2,-1],
    [1,2],[1,-2],[-1,2],[-1,-2]
];

/* -------------------- MOVE GENERATION -------------------- */

function addRayMoves(source, index, directions, moves) {
    const row = Math.floor(index / 8);
    const col = index % 8;
    const piece = source[index];

    for (const [dr, dc] of directions) {
        let r = row + dr;
        let c = col + dc;

        while (inside(r, c)) {
            const target = pieceAt(source, r, c);

            if (!target) {
                moves.push({ from: index, to: r * 8 + c });
            } else {
                if (target.color !== piece.color) {
                    moves.push({ from: index, to: r * 8 + c });
                }

                break;
            }

            r += dr;
            c += dc;
        }
    }
}

function generatePseudoMoves(source, index, options = {}) {
    const attacksOnly = !!options.attacksOnly;
    const piece = source[index];

    if (!piece) return [];

    const row = Math.floor(index / 8);
    const col = index % 8;
    const moves = [];

    function addStep(r, c) {
        if (!inside(r, c)) return;

        const target = pieceAt(source, r, c);

        if (!target || target.color !== piece.color) {
            moves.push({ from: index, to: r * 8 + c });
        }
    }

    switch (piece.type) {
        case "PAWN": {
            const direction = piece.color === "w" ? -1 : 1;
            const startRow = piece.color === "w" ? 6 : 1;

            if (attacksOnly) {
                addStep(row + direction, col - 1);
                addStep(row + direction, col + 1);
                break;
            }

            const oneRow = row + direction;

            if (inside(oneRow, col) && !pieceAt(source, oneRow, col)) {
                moves.push({ from: index, to: oneRow * 8 + col });

                const twoRow = row + direction * 2;

                if (
                    row === startRow &&
                    inside(twoRow, col) &&
                    !pieceAt(source, twoRow, col)
                ) {
                    moves.push({ from: index, to: twoRow * 8 + col });
                }
            }

            for (const dc of [-1, 1]) {
                const r = row + direction;
                const c = col + dc;

                if (!inside(r, c)) continue;

                const target = pieceAt(source, r, c);

                if (target && target.color !== piece.color) {
                    moves.push({ from: index, to: r * 8 + c });
                }
            }

            break;
        }

        case "ROOK":
            addRayMoves(source, index, ROOK_DIRS, moves);
            break;

        case "BISHOP":
            addRayMoves(source, index, BISHOP_DIRS, moves);
            break;

        case "QUEEN":
            addRayMoves(source, index, [...ROOK_DIRS, ...BISHOP_DIRS], moves);

            for (const [dr, dc] of KNIGHT_DIRS) {
                addStep(row + dr, col + dc);
            }

            break;

        case "KNIGHT":
        case "CHAIN":
            for (const [dr, dc] of KNIGHT_DIRS) {
                addStep(row + dr, col + dc);
            }

            break;

        case "DRAGON":
            addRayMoves(source, index, BISHOP_DIRS, moves);

            for (const [dr, dc] of KNIGHT_DIRS) {
                addStep(row + dr, col + dc);
            }

            break;

        case "SNIPER":
            addRayMoves(source, index, BISHOP_DIRS, moves);

            if (!attacksOnly && piece.cooldown <= 0) {
                for (const [dr, dc] of BISHOP_DIRS) {
                    for (let distance = 5; distance < 8; distance++) {
                        const r = row + dr * distance;
                        const c = col + dc * distance;

                        if (!inside(r, c)) break;

                        const target = pieceAt(source, r, c);

                        if (target && target.color !== piece.color) {
                            moves.push({
                                from: index,
                                to: r * 8 + c,
                                special: "sniper"
                            });
                        }
                    }
                }
            }

            break;

        case "TANK":
            addRayMoves(source, index, ROOK_DIRS, moves);
            break;

        case "KING":
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    addStep(row + dr, col + dc);
                }
            }

            break;
    }

    return moves;
}

/* -------------------- TANK SMASH -------------------- */

function tankSmashTargets(source, index) {
    const piece = source[index];

    if (!piece || piece.type !== "TANK" || piece.cooldown > 0) {
        return [];
    }

    const row = Math.floor(index / 8);
    const col = index % 8;
    const targets = [];

    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;

            const r = row + dr;
            const c = col + dc;

            if (!inside(r, c)) continue;

            const target = pieceAt(source, r, c);

            if (target && target.color !== piece.color) {
                targets.push(r * 8 + c);
            }
        }
    }

    return targets;
}

/* -------------------- CHECK DETECTION -------------------- */

function isSquareAttacked(source, targetIndex, byColor) {
    const targetRow = Math.floor(targetIndex / 8);
    const targetCol = targetIndex % 8;

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (!piece || piece.color !== byColor) continue;

        if (piece.type === "TANK" && piece.cooldown <= 0) {
            const tankRow = Math.floor(i / 8);
            const tankCol = i % 8;

            if (
                Math.abs(tankRow - targetRow) <= 1 &&
                Math.abs(tankCol - targetCol) <= 1 &&
                (tankRow !== targetRow || tankCol !== targetCol)
            ) {
                return true;
            }
        }

        const attacks = generatePseudoMoves(source, i, {
            attacksOnly: true
        });

        if (attacks.some(move => move.to === targetIndex)) {
            return true;
        }

        if (piece.type === "SNIPER" && piece.cooldown <= 0) {
            const dr = targetRow - Math.floor(i / 8);
            const dc = targetCol - (i % 8);

            if (Math.abs(dr) === Math.abs(dc) && Math.abs(dr) >= 5) {
                return true;
            }
        }
    }

    return false;
}

function isInCheck(source, color) {
    const kingIndex = getKing(source, color);

    if (kingIndex === -1) return false;

    return isSquareAttacked(source, kingIndex, opponent(color));
}

/* -------------------- ROYAL SUCCESSION -------------------- */

function performSuccession(source, color) {
    if (getKing(source, color) !== -1) return false;

    const candidates = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (!piece || piece.color !== color) continue;

        candidates.push({
            index: i,
            isPawn: piece.type === "PAWN"
        });
    }

    if (!candidates.length) return false;

    const pawns = candidates.filter(candidate => candidate.isPawn);
    const pool = pawns.length ? pawns : candidates;

    const originalKingRow = color === "w" ? 7 : 0;
    const originalKingCol = 4;

    const ranked = pool.map(candidate => {
        const row = Math.floor(candidate.index / 8);
        const col = candidate.index % 8;

        return {
            ...candidate,
            distance:
                Math.abs(row - originalKingRow) +
                Math.abs(col - originalKingCol)
        };
    });

    const nearestDistance = Math.min(
        ...ranked.map(candidate => candidate.distance)
    );

    const nearest = ranked.filter(
        candidate => candidate.distance === nearestDistance
    );

    const chosen = nearest[
        Math.floor(Math.random() * nearest.length)
    ];

    source[chosen.index].type = "KING";
    source[chosen.index].cooldown = 0;

    return true;
}

/* -------------------- APPLYING MOVES -------------------- */

function applyMove(source, move, doCooldown = true, allowSuccession = true) {
    const result = cloneBoard(source);
    const movingPiece = result[move.from];

    if (!movingPiece) return result;

    const captured = result[move.to];

    result[move.to] = movingPiece;
    result[move.from] = null;

    if (move.special === "sniper") {
        movingPiece.cooldown = 4;
    }

    if (doCooldown) {
        decrementCooldowns(result, movingPiece.color);
    }

    if (
        allowSuccession &&
        captured &&
        captured.type === "KING"
    ) {
        performSuccession(result, captured.color);
    }

    return result;
}

function decrementCooldowns(source, color) {
    for (const piece of source) {
        if (piece && piece.color === color && piece.cooldown > 0) {
            piece.cooldown--;
        }
    }
}

function applySmash(source, index, allowSuccession = true) {
    const result = cloneBoard(source);
    const tank = result[index];

    if (!tank || tank.type !== "TANK" || tank.cooldown > 0) {
        return result;
    }

    const targets = tankSmashTargets(source, index);
    const capturedKings = new Set();

    for (const targetIndex of targets) {
        const target = result[targetIndex];

        if (!target || target.color === tank.color) continue;

        if (target.type === "KING") {
            capturedKings.add(target.color);
        }

        result[targetIndex] = null;
    }

    if (allowSuccession) {
        for (const color of capturedKings) {
            performSuccession(result, color);
        }
    }

    tank.cooldown = 6;

    return result;
}

/* -------------------- LEGAL MOVE FILTER -------------------- */

function getLegalMoves(source, color, onlyFrom = null) {
    const safeMoves = [];
    const allMoves = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (!piece || piece.color !== color) continue;

        for (const move of generatePseudoMoves(source, i)) {
            allMoves.push(move);

            const result = applyMove(source, move, false, true);

            if (!isInCheck(result, color)) {
                safeMoves.push(move);
            }
        }
    }

    let available = safeMoves;

    if (available.length === 0 && isInCheck(source, color)) {
        available = allMoves;
    }

    return onlyFrom === null
        ? available
        : available.filter(move => move.from === onlyFrom);
}

function getLegalSmashes(source, color) {
    const safeActions = [];
    const allActions = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (
            !piece ||
            piece.color !== color ||
            piece.type !== "TANK" ||
            piece.cooldown > 0
        ) continue;

        const targets = tankSmashTargets(source, i);

        if (!targets.length) continue;

        const action = { type: "smash", index: i, targets };
        allActions.push(action);

        const result = applySmash(source, i, true);

        if (!isInCheck(result, color)) {
            safeActions.push(action);
        }
    }

    if (safeActions.length) return safeActions;

    if (isInCheck(source, color)) return allActions;

    return [];
}

/* -------------------- PROMOTION -------------------- */

function promotionRank(color) {
    return color === "w" ? 0 : 7;
}

function promotePiece(source, index, type) {
    const piece = source[index];

    if (!piece || piece.type !== "PAWN") return;

    if (!PROMOTION_TYPES.includes(type)) type = "QUEEN";

    piece.type = type;
    piece.cooldown = 0;
}

function evaluatePromotionChoice(source, index, color) {
    let bestType = "QUEEN";
    let bestScore = -Infinity;

    for (const type of PROMOTION_TYPES) {
        const test = cloneBoard(source);
        promotePiece(test, index, type);

        let score = VALUES[type] || 0;
        const moves = generatePseudoMoves(test, index);

        score += moves.length * 3;

        for (const move of moves) {
            const target = test[move.to];

            if (target && target.color !== color) {
                score += (VALUES[target.type] || 0) * 0.12;
            }
        }

        if (isInCheck(test, opponent(color))) score += 30;
        if (isInCheck(test, color)) score -= 1000;

        if (score > bestScore) {
            bestScore = score;
            bestType = type;
        }
    }

    return bestType;
}

function showPromotion(index, color) {
    pendingPromotion = { index, color };
    promotionChoices.innerHTML = "";

    for (const type of PROMOTION_TYPES) {
        const button = document.createElement("button");

        button.className = "promotion-choice";
        button.textContent = PIECE_NAMES[type];

        button.addEventListener("click", () => finishPromotion(type));

        promotionChoices.appendChild(button);
    }

    promotionModal.classList.remove("hidden");
    promotionModal.style.display = "flex";
}

function finishPromotion(type) {
    if (!pendingPromotion) return;

    const { index, color } = pendingPromotion;

    promotePiece(board, index, type);

    pendingPromotion = null;
    promotionModal.classList.add("hidden");
    promotionModal.style.display = "none";

    addHistory(
        `${color === "w" ? "White" : "Black"} promoted to ${PIECE_NAMES[type]}.`
    );

    finishTurn();
}

/* -------------------- TURN CONTROL -------------------- */

function finishTurn() {
    const previousTurn = currentTurn;

    decrementCooldowns(board, previousTurn);
    currentTurn = opponent(currentTurn);

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    renderBoard();
    updateUI();

    if (passPlayTimerEnabled) {
        updateClockUI();
    }

    if (countPieces(board, currentTurn) === 0) {
        endGame(
            opponent(currentTurn),
            "The opposing side has no pieces remaining."
        );

        return;
    }

    if (gameMode === "ai" && currentTurn === "b" && !gameOver) {
        setTimeout(makeAIMove, 450);
    }
}

/* -------------------- HISTORY -------------------- */

function addHistory(message) {
    history.push(message);

    if (moveHistory) {
        moveHistory.innerHTML = history
            .map(item => `<div class="history-item">${escapeHTML(item)}</div>`)
            .join("");

        moveHistory.scrollTop = moveHistory.scrollHeight;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

/* -------------------- GAME END -------------------- */

function endGame(winner, reason) {
    if (gameOver) return;

    gameOver = true;
    aiThinking = false;
    stopClock();

    const winnerName = winner === "w" ? "White" : "Black";

    statusText.textContent = `${winnerName} wins!`;

    showMessage(`${winnerName} wins!`, reason);

    if (gameMode === "ai") {
        updatePlayerRating(winner === "w");
    }
}

/* -------------------- RATING -------------------- */

function updatePlayerRating(playerWon) {
    const expected = 1 / (
        1 + Math.pow(10, (aiDifficulty.rating - playerRating) / 400)
    );

    const actual = playerWon ? 1 : 0;

    playerRating = Math.round(
        playerRating + 32 * (actual - expected)
    );

    addHistory(`Your approximate rating is now ${playerRating}.`);
}

/* -------------------- PLAYER INPUT -------------------- */

function selectSquare(index) {
    if (gameOver || aiThinking) return;

    if (gameMode === "ai" && currentTurn === "b") return;

    const piece = board[index];

    if (chainContinuation !== null) {
        if (piece && piece.color === currentTurn) {
            selectedSquare = index;

            legalMoves = getLegalMoves(
                board,
                currentTurn,
                index
            ).filter(move => board[move.to]);

            renderBoard();
        } else {
            attemptMove(index);
        }

        return;
    }

    if (selectedSquare === null) {
        if (piece && piece.color === currentTurn) {
            selectedSquare = index;
            legalMoves = getLegalMoves(board, currentTurn, index);
            renderBoard();
        }

        return;
    }

    if (selectedSquare === index) {
        selectedSquare = null;
        legalMoves = [];
        renderBoard();

        return;
    }

    const matchingMove = legalMoves.find(move => move.to === index);

    if (matchingMove) {
        executePlayerMove(matchingMove);
        return;
    }

    if (piece && piece.color === currentTurn) {
        selectedSquare = index;
        legalMoves = getLegalMoves(board, currentTurn, index);
        renderBoard();
    } else {
        selectedSquare = null;
        legalMoves = [];
        renderBoard();
    }
}

function attemptMove(index) {
    const matchingMove = legalMoves.find(move => move.to === index);

    if (matchingMove) {
        executePlayerMove(matchingMove);
    }
}

function executePlayerMove(move) {
    const movingPiece = board[move.from];

    if (!movingPiece) return;

    const wasChain = movingPiece.type === "CHAIN";
    const captured = board[move.to];

    board = applyMove(board, move, false, true);
    lastMove = move;

    addHistory(
        `${movingPiece.color === "w" ? "White" : "Black"} ` +
        `${PIECE_NAMES[movingPiece.type]}: ` +
        `${squareName(Math.floor(move.from / 8), move.from % 8)} → ` +
        `${squareName(Math.floor(move.to / 8), move.to % 8)}`
    );

    selectedSquare = null;
    legalMoves = [];

    const movedPiece = board[move.to];

    if (
        movedPiece &&
        movedPiece.type === "PAWN" &&
        Math.floor(move.to / 8) === promotionRank(movedPiece.color)
    ) {
        if (gameMode === "ai" && movedPiece.color === "b") {
            const choice = evaluatePromotionChoice(board, move.to, "b");

            promotePiece(board, move.to, choice);

            addHistory(`AI promoted to ${PIECE_NAMES[choice]}.`);
        } else {
            renderBoard();
            showPromotion(move.to, movedPiece.color);

            return;
        }
    }

    renderBoard();

    if (wasChain && captured) {
        continuePlayerChain(move.to);
        return;
    }

    finishTurn();
}

function continuePlayerChain(index) {
    const followUps = getLegalMoves(
        board,
        currentTurn,
        index
    ).filter(move => board[move.to]);

    if (followUps.length > 0) {
        chainContinuation = index;
        selectedSquare = index;
        legalMoves = followUps;

        statusText.textContent = "Chain Knight: choose another capture!";

        renderBoard();

        return;
    }

    finishTurn();
}

/* -------------------- ABILITIES -------------------- */

function useTankSmash(index) {
    if (gameOver || aiThinking) return;

    const tank = board[index];

    if (
        !tank ||
        tank.type !== "TANK" ||
        tank.color !== currentTurn
    ) return;

    const action = getLegalSmashes(board, currentTurn)
        .find(item => item.index === index);

    if (!action) {
        statusText.textContent = "That Tank cannot use Smash right now.";
        return;
    }

    board = applySmash(board, index, true);

    addHistory(
        `${currentTurn === "w" ? "White" : "Black"} Tank used SMASH.`
    );

    renderBoard();
    finishTurn();
}

function renderAbilityButtons() {
    if (!abilityButtons) return;

    abilityButtons.innerHTML = "";

    if (selectedSquare === null) return;

    const piece = board[selectedSquare];

    if (!piece || piece.color !== currentTurn) return;

    if (piece.type === "TANK") {
        const button = document.createElement("button");

        button.textContent = piece.cooldown > 0
            ? `Smash: ${piece.cooldown} turns`
            : "SMASH";

        button.disabled =
            piece.cooldown > 0 ||
            !getLegalSmashes(board, currentTurn)
                .some(action => action.index === selectedSquare);

        button.addEventListener("click", () => {
            useTankSmash(selectedSquare);
        });

        abilityButtons.appendChild(button);
    }

    if (piece.type === "SNIPER") {
        const button = document.createElement("button");

        button.textContent = piece.cooldown > 0
            ? `Sniper cooldown: ${piece.cooldown}`
            : "Sniper ready";

        button.disabled = true;

        abilityButtons.appendChild(button);
    }
}

/* -------------------- BOARD RENDERING -------------------- */

function renderBoard() {
    if (!boardElement) return;

    boardElement.innerHTML = "";

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const index = row * 8 + col;
            const square = document.createElement("button");

            square.type = "button";

            square.className =
                "square " + ((row + col) % 2 === 0 ? "light" : "dark");

            if (selectedSquare === index) {
                square.classList.add("selected");
            }

            const move = legalMoves.find(item => item.to === index);

            if (move) {
                square.classList.add(
                    board[index] ? "capture-move" : "legal-move"
                );
            }

            if (
                lastMove &&
                (lastMove.from === index || lastMove.to === index)
            ) {
                square.classList.add("last-move");
            }

            const piece = board[index];

            if (piece) {
                const wrapper = document.createElement("span");

                wrapper.className =
                    `piece-wrapper ${piece.color === "w"
                        ? "white-piece"
                        : "black-piece"}`;

                const symbol = document.createElement("span");

                symbol.className = `piece piece-${piece.type.toLowerCase()}`;

                symbol.textContent = piece.type === "DRAGON"
                    ? "🐉"
                    : SYMBOLS[piece.color][piece.type] || "?";

                wrapper.appendChild(symbol);

                const accessories = {
                    SNIPER: "rifle",
                    CHAIN: "⛓️",
                    TANK: "💪",
                    QUEEN: "♞"
                };

                if (accessories[piece.type]) {
                    const accessory = document.createElement("span");

                    accessory.className =
                        `piece-accessory accessory-${piece.type.toLowerCase()}`;

                    accessory.textContent =
                        accessories[piece.type] === "rifle"
                            ? ""
                            : accessories[piece.type];

                    wrapper.appendChild(accessory);
                }

                wrapper.title =
                    `${piece.color === "w" ? "White" : "Black"} ` +
                    PIECE_NAMES[piece.type];

                square.appendChild(wrapper);

                if (piece.cooldown > 0) {
                    const cooldown = document.createElement("span");

                    cooldown.className = "cooldown-indicator";
                    cooldown.textContent = piece.cooldown;

                    square.appendChild(cooldown);
                }
            }

            square.addEventListener("click", () => selectSquare(index));

            boardElement.appendChild(square);
        }
    }

    renderAbilityButtons();
}

/* -------------------- UI -------------------- */

function updateUI() {
    if (turnLabel) {
        turnLabel.textContent =
            currentTurn === "w" ? "White to move" : "Black to move";
    }

    if (whiteLabel) {
        whiteLabel.textContent =
            `White pieces: ${countPieces(board, "w")}`;
    }

    if (blackLabel) {
        blackLabel.textContent =
            `Black pieces: ${countPieces(board, "b")}`;
    }

    if (selectedText) {
        selectedText.textContent =
            selectedSquare === null
                ? "Select a piece"
                : `Selected: ${PIECE_NAMES[board[selectedSquare]?.type] || "Piece"}`;
    }

    if (!gameOver && statusText) {
        statusText.textContent = isInCheck(board, currentTurn)
            ? "King under attack! Protect your King."
            : "Capture every enemy piece to win.";
    }

    renderAbilityButtons();

    if (passPlayTimerEnabled) {
        updateClockUI();
    }
}

/* -------------------- AI EVALUATION -------------------- */

function evaluateBoard(source) {
    let score = 0;

    for (const piece of source) {
        if (!piece) continue;

        const value = VALUES[piece.type] || 0;

        score += piece.color === "b" ? value : -value;

        if (piece.type === "SNIPER" && piece.cooldown === 0) {
            score += piece.color === "b" ? 20 : -20;
        }

        if (piece.type === "TANK" && piece.cooldown === 0) {
            score += piece.color === "b" ? 15 : -15;
        }
    }

    if (isInCheck(source, "w")) score += 80;
    if (isInCheck(source, "b")) score -= 80;

    return score;
}

function getAllAIActions(source, color) {
    const actions = getLegalMoves(source, color).map(move => ({
        type: "move",
        move
    }));

    for (const smash of getLegalSmashes(source, color)) {
        actions.push({
            type: "smash",
            index: smash.index
        });
    }

    return actions;
}

function applyAIAction(source, action) {
    if (action.type === "smash") {
        const result = applySmash(source, action.index, true);
        const tank = result[action.index];

        if (tank) decrementCooldowns(result, tank.color);

        return result;
    }

    const result = applyMove(source, action.move, true, true);
    const piece = result[action.move.to];

    if (
        piece &&
        piece.type === "PAWN" &&
        Math.floor(action.move.to / 8) === promotionRank(piece.color)
    ) {
        const choice = evaluatePromotionChoice(
            result,
            action.move.to,
            piece.color
        );

        promotePiece(result, action.move.to, choice);
    }

    return result;
}

/* -------------------- MINIMAX AI -------------------- */

function minimax(source, depth, maximizing, alpha, beta) {
    if (depth <= 0) return evaluateBoard(source);

    const color = maximizing ? "b" : "w";
    const actions = getAllAIActions(source, color);

    if (actions.length === 0) return evaluateBoard(source);

    if (maximizing) {
        let best = -Infinity;

        for (const action of actions) {
            const next = applyAIAction(source, action);

            const score = minimax(
                next,
                depth - 1,
                false,
                alpha,
                beta
            );

            best = Math.max(best, score);
            alpha = Math.max(alpha, score);

            if (beta <= alpha) break;
        }

        return best;
    }

    let best = Infinity;

    for (const action of actions) {
        const next = applyAIAction(source, action);

        const score = minimax(
            next,
            depth - 1,
            true,
            alpha,
            beta
        );

        best = Math.min(best, score);
        beta = Math.min(beta, score);

        if (beta <= alpha) break;
    }

    return best;
}

function chooseAIMove() {
    const actions = getAllAIActions(board, "b");

    if (!actions.length) return null;

    let bestAction = null;
    let bestScore = -Infinity;

    for (const action of actions) {
        const next = applyAIAction(board, action);

        let score = minimax(
            next,
            aiDifficulty.depth - 1,
            false,
            -Infinity,
            Infinity
        );

        score += Math.random() * aiDifficulty.randomness;

        if (score > bestScore) {
            bestScore = score;
            bestAction = action;
        }
    }

    return bestAction;
}

/* -------------------- AI CHAIN CAPTURES -------------------- */

function performAIChainCaptures(startIndex) {
    let currentIndex = startIndex;
    let captureCount = 0;

    while (!gameOver) {
        const followUps = getLegalMoves(
            board,
            "b",
            currentIndex
        ).filter(move => board[move.to]);

        if (!followUps.length) break;

        followUps.sort((a, b) => {
            const valueA = VALUES[board[a.to]?.type] || 0;
            const valueB = VALUES[board[b.to]?.type] || 0;

            return valueB - valueA;
        });

        const move = followUps[0];
        const chainPiece = board[move.from];
        const captured = board[move.to];

        if (!chainPiece || chainPiece.type !== "CHAIN" || !captured) {
            break;
        }

        board = applyMove(board, move, false, true);
        lastMove = move;
        captureCount++;

        addHistory(
            `Black Chain Knight continued its capture to ` +
            `${squareName(Math.floor(move.to / 8), move.to % 8)}.`
        );

        renderBoard();
        currentIndex = move.to;

        if (captureCount >= 64) break;
    }
}

/* -------------------- AI TURN -------------------- */

function makeAIMove() {
    if (gameOver || currentTurn !== "b" || aiThinking) return;

    aiThinking = true;

    statusText.textContent = `${aiDifficulty.name} AI is thinking...`;

    setTimeout(() => {
        if (gameOver || currentTurn !== "b") {
            aiThinking = false;
            return;
        }

        const action = chooseAIMove();

        if (!action) {
            aiThinking = false;

            if (countPieces(board, "b") === 0) {
                endGame("w", "The AI has no pieces remaining.");
                return;
            }

            addHistory("Black has no available move and passes.");

            finishTurn();

            return;
        }

        if (action.type === "smash") {
            board = applySmash(board, action.index, true);

            addHistory("Black Tank used SMASH.");

            aiThinking = false;

            renderBoard();
            finishTurn();

            return;
        }

        const move = action.move;
        const movingPiece = board[move.from];

        if (!movingPiece) {
            aiThinking = false;
            return;
        }

        const wasChain = movingPiece.type === "CHAIN";

        board = applyMove(board, move, false, true);
        lastMove = move;

        addHistory(
            `Black ${PIECE_NAMES[movingPiece.type]}: ` +
            `${squareName(Math.floor(move.from / 8), move.from % 8)} → ` +
            `${squareName(Math.floor(move.to / 8), move.to % 8)}`
        );

        const movedPiece = board[move.to];

        if (
            movedPiece &&
            movedPiece.type === "PAWN" &&
            Math.floor(move.to / 8) === 7
        ) {
            const choice = evaluatePromotionChoice(board, move.to, "b");

            promotePiece(board, move.to, choice);

            addHistory(`AI promoted to ${PIECE_NAMES[choice]}.`);
        }

        renderBoard();

        if (wasChain && board[move.to]) {
            performAIChainCaptures(move.to);
        }

        aiThinking = false;
        finishTurn();
    }, 250);
}

/* -------------------- MENU NAVIGATION -------------------- */

function showScreen(screen) {
    for (const element of [
        homeScreen,
        difficultyScreen,
        gameScreen,
        rulesScreen
    ]) {
        if (!element) continue;

        element.classList.add("hidden");
        element.style.display = "none";
    }

    if (!screen) return;

    screen.classList.remove("hidden");
    screen.style.display = "flex";
}

function startGame(mode, difficulty = null) {
    stopClock();

    gameMode = mode;
    aiDifficulty = difficulty || DIFFICULTIES[0];

    passPlayTimerEnabled =
        mode === "pass" && passPlayTimerChoice;

    clockSeconds = { w: 300, b: 300 };
    clockDisplay.style.display = "none";

    board = createStartingBoard();
    currentTurn = "w";
    selectedSquare = null;
    legalMoves = [];
    gameOver = false;
    pendingPromotion = null;
    chainContinuation = null;
    history = [];
    lastMove = null;
    aiThinking = false;

    hideMessage();

    if (promotionModal) {
        promotionModal.classList.add("hidden");
        promotionModal.style.display = "none";
    }

    if (moveHistory) {
        moveHistory.innerHTML = "";
    }

    showScreen(gameScreen);

    renderBoard();
    updateUI();

    addHistory("New game started.");

    if (gameMode === "ai") {
        addHistory(
            `Playing against ${aiDifficulty.name} AI ` +
            `(${aiDifficulty.rating} target rating).`
        );
    }

    if (passPlayTimerEnabled) {
        startClock();
    }
}

/* -------------------- BUTTON EVENTS -------------------- */

if (passPlayButton) {
    passPlayButton.addEventListener("click", () => {
        passPlaySetup.style.display = "flex";
    });
}

if (aiButton) {
    aiButton.addEventListener("click", () => {
        showScreen(difficultyScreen);
    });
}

if (backButton) {
    backButton.addEventListener("click", () => {
        showScreen(homeScreen);
    });
}

if (leaveGameButton) {
    leaveGameButton.addEventListener("click", () => {
        stopClock();
        gameOver = true;
        aiThinking = false;
        showScreen(homeScreen);
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
        stopClock();
        gameOver = true;
        aiThinking = false;
        showScreen(homeScreen);
    });
}

if (rulesButton) {
    rulesButton.addEventListener("click", () => {
        showScreen(rulesScreen);
    });
}

if (rulesBackButton) {
    rulesBackButton.addEventListener("click", () => {
        showScreen(homeScreen);
    });
}

if (newGameButton) {
    newGameButton.addEventListener("click", () => {
        startGame(gameMode, aiDifficulty);
    });
}

if (messageClose) {
    messageClose.addEventListener("click", hideMessage);
}

/* -------------------- DIFFICULTY BUTTONS -------------------- */

function setupDifficultyButtons() {
    if (!difficultyScreen) return;

    const existing =
        difficultyScreen.querySelectorAll("[data-difficulty]");

    existing.forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.difficulty);
            const difficulty = DIFFICULTIES[index];

            if (difficulty) {
                startGame("ai", difficulty);
            }
        });
    });

    if (existing.length === 0) {
        const container = document.createElement("div");

        container.className = "difficulty-options";

        DIFFICULTIES.forEach((difficulty, index) => {
            const button = document.createElement("button");

            button.textContent =
                `${difficulty.name} — ${difficulty.rating}`;

            button.dataset.difficulty = index;

            button.addEventListener("click", () => {
                startGame("ai", difficulty);
            });

            container.appendChild(button);
        });

        difficultyScreen.appendChild(container);
    }
}

setupDifficultyButtons();
showScreen(homeScreen);

/* =========================================================
   BOARD TABS AND RESIGNATION
   ========================================================= */

const boardTab = document.getElementById("boardTab");
const historyTab = document.getElementById("historyTab");
const resignTab = document.getElementById("resignTab");
const historyPanel = document.getElementById("historyPanel");

const resignModal = document.getElementById("resignModal");
const cancelResign = document.getElementById("cancelResign");
const confirmResign = document.getElementById("confirmResign");

function setGameTab(tab) {
    if (!boardTab || !historyTab || !resignTab) return;

    boardTab.classList.toggle("active", tab === "board");
    historyTab.classList.toggle("active", tab === "history");

    if (historyPanel) {
        historyPanel.classList.toggle("hidden", tab !== "history");
    }
}

if (boardTab) {
    boardTab.addEventListener("click", () => setGameTab("board"));
}

if (historyTab) {
    historyTab.addEventListener("click", () => {
        setGameTab("history");

        if (moveHistory) {
            moveHistory.scrollTop = moveHistory.scrollHeight;
        }
    });
}

if (resignTab) {
    resignTab.addEventListener("click", () => {
        if (gameOver || !resignModal) return;

        resignModal.classList.remove("hidden");
        resignModal.style.display = "flex";
    });
}

if (cancelResign) {
    cancelResign.addEventListener("click", () => {
        resignModal.classList.add("hidden");
        resignModal.style.display = "none";
    });
}

if (confirmResign) {
    confirmResign.addEventListener("click", () => {
        resignModal.classList.add("hidden");
        resignModal.style.display = "none";

        if (gameOver) return;

        endGame(
            opponent(currentTurn),
            `${currentTurn === "w" ? "White" : "Black"} resigned.`
        );
    });
}

const originalStartGame = startGame;

startGame = function(mode, difficulty = null) {
    originalStartGame(mode, difficulty);

    setGameTab("board");

    if (resignModal) {
        resignModal.classList.add("hidden");
        resignModal.style.display = "none";
    }
};

if (leaveGameButton) {
    leaveGameButton.addEventListener("click", () => setGameTab("board"));
}

if (homeButton) {
    homeButton.addEventListener("click", () => setGameTab("board"));
}

setGameTab("board");

/* =========================================================
   CHESS2 — DAILY AND INFINITE PUZZLES
   ========================================================= */

let puzzleState = null;
let puzzleBasePosition = null;
let puzzleMode = "daily";

const puzzleMenuScreen = document.createElement("section");

puzzleMenuScreen.className = "screen";
puzzleMenuScreen.id = "puzzleMenuScreen";

puzzleMenuScreen.style.cssText =
    "display:none;flex-direction:column;align-items:center;" +
    "justify-content:center;gap:16px;padding:20px;width:100%;";

puzzleMenuScreen.innerHTML = `
    <h1>Chess2 Puzzles</h1>
    <p>Test your tactics and endgame skills.</p>
    <button id="dailyPuzzleButton">♟ &nbsp; Daily Challenge</button>
    <button id="infinitePuzzleButton">∞ &nbsp; Infinite Puzzles</button>
    <button id="puzzleMenuBack">← Back to Home</button>
`;

const puzzleGameScreen = document.createElement("section");

puzzleGameScreen.className = "screen";
puzzleGameScreen.id = "puzzleGameScreen";

puzzleGameScreen.style.cssText =
    "display:none;flex-direction:column;align-items:center;" +
    "gap:10px;padding:10px;width:100%;";

puzzleGameScreen.innerHTML = `
    <h2 id="puzzleHeading">Chess2 Puzzle</h2>
    <p id="puzzleStatus">Complete the puzzle objective.</p>
    <div id="puzzleBoard" class="board"></div>
    <div id="puzzleControls" style="
        display:flex;gap:8px;flex-wrap:wrap;justify-content:center;
    "></div>
    <button id="puzzleBackButton">Back to Puzzles</button>
`;

document.body.appendChild(puzzleMenuScreen);
document.body.appendChild(puzzleGameScreen);

const puzzlesHomeButton = document.createElement("button");

puzzlesHomeButton.textContent = "Puzzles";
puzzlesHomeButton.id = "puzzlesHomeButton";

if (homeScreen) {
    homeScreen.appendChild(puzzlesHomeButton);
}

const originalPuzzleShowScreen = showScreen;

showScreen = function(screen) {
    puzzleMenuScreen.style.display = "none";
    puzzleGameScreen.style.display = "none";

    originalPuzzleShowScreen(screen);
};

function showPuzzleScreen(screen) {
    showScreen(screen);
}

/* -------------------- PUZZLE RANDOMNESS -------------------- */

function puzzleSeedFromDate() {
    const date = new Date();

    const text =
        date.getFullYear() + "-" +
        (date.getMonth() + 1) + "-" +
        date.getDate();

    let seed = 0;

    for (let i = 0; i < text.length; i++) {
        seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
    }

    return seed || 1;
}

function makePuzzleRandom(seed) {
    let value = seed >>> 0;

    return function() {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

/* -------------------- PROCEDURAL PUZZLE HELPERS -------------------- */

function puzzleRandomInt(min, max, random) {
    return Math.floor(random() * (max - min + 1)) + min;
}

function puzzleRandomSquare(random, occupied) {
    for (let attempt = 0; attempt < 150; attempt++) {
        const index = puzzleRandomInt(0, 63, random);

        if (!occupied.has(index)) {
            occupied.add(index);
            return index;
        }
    }

    return -1;
}

/* -------------------- PROCEDURAL MIDGAME -------------------- */

function generateProceduralMidgame(random) {
    const position = Array(64).fill(null);
    const occupied = new Set();

    const queenSquare = puzzleRandomSquare(random, occupied);
    const whiteKingSquare = puzzleRandomSquare(random, occupied);
    const blackKingSquare = puzzleRandomSquare(random, occupied);

    if (
        queenSquare < 0 ||
        whiteKingSquare < 0 ||
        blackKingSquare < 0
    ) return null;

    position[queenSquare] = makePiece("QUEEN", "w");
    position[whiteKingSquare] = makePiece("KING", "w");
    position[blackKingSquare] = makePiece("KING", "b");

    const possibleTargets = generatePseudoMoves(position, queenSquare)
        .filter(move => !position[move.to]);

    if (!possibleTargets.length) return null;

    const chosen = possibleTargets[
        puzzleRandomInt(0, possibleTargets.length - 1, random)
    ];

    const enemyTypes = [
        "ROOK", "BISHOP", "KNIGHT",
        "DRAGON", "SNIPER", "TANK", "QUEEN"
    ];

    const targetType = enemyTypes[
        puzzleRandomInt(0, enemyTypes.length - 1, random)
    ];

    position[chosen.to] = makePiece(targetType, "b");

    const extraTypes = ["PAWN", "PAWN", "KNIGHT", "BISHOP", "ROOK"];

    for (let i = 0; i < puzzleRandomInt(1, 4, random); i++) {
        const square = puzzleRandomSquare(random, occupied);

        if (square < 0 || position[square]) continue;

        const type = extraTypes[
            puzzleRandomInt(0, extraTypes.length - 1, random)
        ];

        position[square] = makePiece(
            type,
            random() < 0.5 ? "w" : "b"
        );
    }

    // Check that extra pieces have not blocked the intended move.
    const stillReachable = generatePseudoMoves(position, queenSquare)
        .some(move => move.to === chosen.to);

    if (!stillReachable) return null;

    return {
        board: position,
        kind: "midgame",
        solution: {
            from: queenSquare,
            to: chosen.to
        },
        targetName: PIECE_NAMES[targetType]
    };
}

/* -------------------- PROCEDURAL ENDGAME -------------------- */

function generateProceduralEndgame(random) {
    const position = Array(64).fill(null);
    const occupied = new Set();

    const queenSquare = puzzleRandomSquare(random, occupied);
    const whiteKingSquare = puzzleRandomSquare(random, occupied);
    const blackKingSquare = puzzleRandomSquare(random, occupied);

    if (
        queenSquare < 0 ||
        whiteKingSquare < 0 ||
        blackKingSquare < 0
    ) return null;

    position[queenSquare] = makePiece("QUEEN", "w");
    position[whiteKingSquare] = makePiece("KING", "w");
    position[blackKingSquare] = makePiece("KING", "b");

    const sequence = [];
    let currentQueenSquare = queenSquare;

    const enemyTypes = ["BISHOP", "ROOK", "KNIGHT", "TANK", "SNIPER"];

    for (let step = 0; step < 2; step++) {
        const possible = generatePseudoMoves(position, currentQueenSquare)
            .filter(move => !position[move.to]);

        if (!possible.length) return null;

        const chosen = possible[
            puzzleRandomInt(0, possible.length - 1, random)
        ];

        const type = enemyTypes[
            puzzleRandomInt(0, enemyTypes.length - 1, random)
        ];

        // Place the enemy piece on the chosen square.
        position[chosen.to] = makePiece(type, "b");

        sequence.push({
            from: currentQueenSquare,
            to: chosen.to
        });

        // Simulate the Queen capturing it so the next step
        // starts from the Queen's new square.
        position[chosen.to] = position[currentQueenSquare];
        position[currentQueenSquare] = null;

        currentQueenSquare = chosen.to;
    }

    // The final target must be the Black King.
    const finalMoves = generatePseudoMoves(position, currentQueenSquare)
        .filter(move => move.to === blackKingSquare);

    if (!finalMoves.length) return null;

    sequence.push({
        from: currentQueenSquare,
        to: blackKingSquare
    });

    return {
        board: position,
        kind: "endgame",
        sequence
    };
}

/* -------------------- PUZZLE GENERATOR -------------------- */

function generatePuzzle(seed) {
    const random = makePuzzleRandom(seed);

    for (let attempt = 0; attempt < 80; attempt++) {
        const generated = random() < 0.5
            ? generateProceduralMidgame(random)
            : generateProceduralEndgame(random);

        if (!generated) continue;

        if (generated.kind === "midgame") {
            const moves = generatePseudoMoves(
                generated.board,
                generated.solution.from
            );

            if (!moves.some(move =>
                move.to === generated.solution.to
            )) continue;
        } else {
            let valid = true;
            let testBoard = cloneBoard(generated.board);

            for (const move of generated.sequence) {
                if (
                    !testBoard[move.from] ||
                    !testBoard[move.to] ||
                    testBoard[move.to].color !== "b" ||
                    !generatePseudoMoves(testBoard, move.from)
                        .some(item => item.to === move.to)
                ) {
                    valid = false;
                    break;
                }

                testBoard = applyMove(testBoard, move, false, false);
            }

            if (!valid) continue;
        }

        return generated;
    }

    // Fallback position if the random generator cannot find one.
    return {
        board: createMidgamePuzzleFallback(),
        kind: "midgame",
        solution: { from: 35, to: 51 },
        targetName: "Rook"
    };
}

function createMidgamePuzzleFallback() {
    const position = Array(64).fill(null);

    position[60] = makePiece("KING", "w");
    position[4] = makePiece("KING", "b");

    position[35] = makePiece("QUEEN", "w");
    position[51] = makePiece("ROOK", "b");
    position[21] = makePiece("BISHOP", "b");
    position[42] = makePiece("KNIGHT", "w");
    position[13] = makePiece("PAWN", "b");
    position[48] = makePiece("PAWN", "w");

    return position;
}

/* -------------------- PUZZLE START -------------------- */

function startPuzzle(mode) {
    stopClock();
    clockDisplay.style.display = "none";

    puzzleMode = mode;

    const seed = mode === "daily"
        ? puzzleSeedFromDate()
        : Math.floor(Math.random() * 4294967295);

    const generated = generatePuzzle(seed);

    puzzleBasePosition = cloneBoard(generated.board);

    puzzleState = {
        board: cloneBoard(generated.board),
        kind: generated.kind,
        solution: generated.solution || null,
        sequence: generated.sequence || [],
        sequenceIndex: 0,
        selected: null,
        moves: [],
        chainAt: null,
        solved: false,
        mistakes: 0,
        targetName: generated.targetName || null
    };

    document.getElementById("puzzleHeading").textContent =
        mode === "daily" ? "Find the Best Move" : "A New Challenge";

    setPuzzleInstruction();

    showPuzzleScreen(puzzleGameScreen);
    renderPuzzleBoard();
}

function setPuzzleInstruction() {
    const p = puzzleState;

    if (!p) return;

    const status = document.getElementById("puzzleStatus");

    if (!status) return;

    if (p.kind === "midgame") {
        status.textContent =
            "Find the best move. Look carefully at the position.";
    } else {
        status.textContent =
            "Find a way to win. Think about the order of your captures.";
    }
}

/* -------------------- PUZZLE SMASH HELPERS -------------------- */

function getPuzzleSmashes(source) {
    const actions = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (
            piece &&
            piece.color === "w" &&
            piece.type === "TANK" &&
            piece.cooldown <= 0
        ) {
            const targets = tankSmashTargets(source, i);

            if (targets.length) {
                actions.push({ index: i, targets });
            }
        }
    }

    return actions;
}

/* -------------------- PUZZLE BOARD -------------------- */

function renderPuzzleBoard() {
    if (!puzzleState) return;

    const element = document.getElementById("puzzleBoard");
    const controls = document.getElementById("puzzleControls");

    element.innerHTML = "";
    controls.innerHTML = "";

    element.style.display = "grid";
    element.style.gridTemplateColumns = "repeat(8, 1fr)";
    element.style.width = "min(100%, 620px)";
    element.style.aspectRatio = "1";
    element.style.gap = "0";

    const p = puzzleState;

    for (let i = 0; i < 64; i++) {
        const row = Math.floor(i / 8);
        const col = i % 8;

        const square = document.createElement("button");

        square.type = "button";

        square.className =
            "square " + ((row + col) % 2 === 0 ? "light" : "dark");

        const piece = p.board[i];

        if (p.selected === i) {
            square.classList.add("selected");
        }

        if (p.moves.some(move => move.to === i)) {
            square.classList.add(
                piece ? "capture-move" : "legal-move"
            );
        }

        if (piece) {
            const symbol = document.createElement("span");

            symbol.textContent = piece.type === "DRAGON"
                ? "🐉"
                : SYMBOLS[piece.color][piece.type];

            symbol.style.fontSize = "clamp(23px, 8vw, 48px)";
            symbol.style.lineHeight = "1";
            symbol.style.color =
                piece.color === "w" ? "#ffffff" : "#202020";

            symbol.style.textShadow =
                piece.color === "w"
                    ? "1px 2px 3px #222"
                    : "1px 1px 2px #fff";

            square.appendChild(symbol);

            square.title =
                `${piece.color === "w" ? "White" : "Black"} ` +
                PIECE_NAMES[piece.type];
        }

        square.addEventListener("click", () => handlePuzzleSquare(i));

        element.appendChild(square);
    }

    // Only one Smash click handler is attached here.
    if (p.selected !== null) {
        const selectedPiece = p.board[p.selected];

        if (selectedPiece?.type === "TANK") {
            const smash = getPuzzleSmashes(p.board)
                .find(action => action.index === p.selected);

            const button = document.createElement("button");

            button.textContent = "SMASH";
            button.disabled = !smash || p.solved;

            button.addEventListener("click", () => {
                if (!smash || p.solved) return;

                const selected = p.selected;
                const targets = smash.targets.slice();

                const expected = p.kind === "midgame"
                    ? p.solution
                    : p.sequence[p.sequenceIndex];

                const matches = expected &&
                    expected.from === selected &&
                    targets.includes(expected.to);

                p.board = applySmash(p.board, selected, false);

                if (matches && p.kind === "midgame") {
                    solvePuzzle("You found the winning Smash!");
                    return;
                }

                resetPuzzle("That wasn't the intended tactic. Try again.");
            });

            controls.appendChild(button);
        }
    }

    if (p.chainAt !== null) {
        const message = document.createElement("p");

        message.textContent = "Chain Knight: continue capturing!";

        controls.appendChild(message);
    }
}

/* -------------------- PUZZLE INPUT -------------------- */

function handlePuzzleSquare(index) {
    const p = puzzleState;

    if (!p || p.solved) return;

    const piece = p.board[index];

    if (p.chainAt !== null) {
        if (index === p.chainAt) return;

        const move = p.moves.find(item => item.to === index);

        if (move) playPuzzleMove(move);

        return;
    }

    if (piece && piece.color === "w") {
        p.selected = index;
        p.moves = generatePseudoMoves(p.board, index);

        renderPuzzleBoard();

        return;
    }

    const move = p.moves.find(item => item.to === index);

    if (move) {
        playPuzzleMove(move);
    }
}

function playPuzzleMove(move) {
    const p = puzzleState;

    if (!p || p.solved) return;

    const movingPiece = p.board[move.from];
    const captured = p.board[move.to];

    if (!movingPiece) return;

    p.board = applyMove(p.board, move, false, false);

    p.selected = null;
    p.moves = [];

    if (movingPiece.type === "CHAIN" && captured) {
        const followUps = generatePseudoMoves(p.board, move.to)
            .filter(item => p.board[item.to]);

        if (followUps.length) {
            p.chainAt = move.to;
            p.selected = move.to;
            p.moves = followUps;

            renderPuzzleBoard();

            return;
        }
    }

    finishPuzzleMove(move);
}

/* -------------------- PUZZLE VALIDATION -------------------- */

function finishPuzzleMove(move = null) {
    const p = puzzleState;

    if (!p || p.solved) return;

    decrementCooldowns(p.board, "w");

    p.chainAt = null;
    p.selected = null;
    p.moves = [];

    if (p.kind === "midgame") {
        const solution = p.solution;

        if (
            move &&
            move.from === solution.from &&
            move.to === solution.to
        ) {
            solvePuzzle("You found the winning move!");
            return;
        }

        resetPuzzle("Not quite. Look for the strongest capture.");

        return;
    }

    const expected = p.sequence[p.sequenceIndex];

    if (
        expected &&
        move &&
        move.from === expected.from &&
        move.to === expected.to
    ) {
        p.sequenceIndex++;

        if (p.sequenceIndex >= p.sequence.length) {
            solvePuzzle("You found the winning sequence!");
            return;
        }

        document.getElementById("puzzleStatus").textContent =
            p.sequenceIndex === p.sequence.length - 1
                ? "One final capture remains. Find it!"
                : "Good move. Keep going.";

        renderPuzzleBoard();

        return;
    }

    resetPuzzle("That wasn't the intended move. Try again.");
}

function solvePuzzle(message) {
    const p = puzzleState;

    if (!p) return;

    p.solved = true;

    document.getElementById("puzzleStatus").textContent =
        `PUZZLE SOLVED! ${message}`;

    renderPuzzleBoard();

    const controls = document.getElementById("puzzleControls");

    controls.innerHTML = "";

    const next = document.createElement("button");

    next.textContent =
        puzzleMode === "daily" ? "Replay Puzzle" : "Generate Next Puzzle ∞";

    next.addEventListener("click", () => startPuzzle(puzzleMode));

    controls.appendChild(next);
}

function resetPuzzle(message) {
    const p = puzzleState;

    if (!p) return;

    p.mistakes++;
    p.board = cloneBoard(puzzleBasePosition);
    p.selected = null;
    p.moves = [];
    p.chainAt = null;
    p.sequenceIndex = 0;

    document.getElementById("puzzleStatus").textContent = message;

    renderPuzzleBoard();
}

/* -------------------- PUZZLE NAVIGATION -------------------- */

if (puzzlesHomeButton) {
    puzzlesHomeButton.addEventListener("click", () => {
        showPuzzleScreen(puzzleMenuScreen);
    });
}

document.getElementById("dailyPuzzleButton")
    .addEventListener("click", () => startPuzzle("daily"));

document.getElementById("infinitePuzzleButton")
    .addEventListener("click", () => startPuzzle("infinite"));

document.getElementById("puzzleMenuBack")
    .addEventListener("click", () => showScreen(homeScreen));

document.getElementById("puzzleBackButton")
    .addEventListener("click", () => showPuzzleScreen(puzzleMenuScreen));

/* =========================================================
   PUZZLE MENU VISUAL DESIGN
   ========================================================= */

const puzzleUpgradeStyle = document.createElement("style");

puzzleUpgradeStyle.textContent = `
    #puzzleMenuScreen {
        position: relative;
        overflow: hidden;
        min-height: 70vh;
        border-radius: 22px;
        background:
            radial-gradient(circle at 15% 10%, rgba(129,182,76,.22), transparent 35%),
            radial-gradient(circle at 90% 90%, rgba(207,169,76,.16), transparent 35%),
            linear-gradient(145deg, #252923, #171a17 70%, #252b22);
        border: 1px solid rgba(190,164,93,.35);
        box-shadow: 0 15px 45px rgba(0,0,0,.4);
    }

    #puzzleMenuScreen h1 {
        color: #f0d58a;
        font-size: clamp(30px, 7vw, 44px);
        text-shadow: 0 3px 12px rgba(0,0,0,.6);
        margin-bottom: 0;
    }

    #puzzleMenuScreen p {
        color: #c8c9bd;
        text-align: center;
        max-width: 330px;
        line-height: 1.5;
    }

    #puzzleMenuScreen button {
        width: min(100%, 330px);
        min-height: 64px;
        padding: 14px 20px;
        border-radius: 15px;
        border: 1px solid rgba(255,255,255,.13);
        color: #fff;
        font-size: 17px;
        font-weight: 800;
        letter-spacing: .3px;
        cursor: pointer;
        background: linear-gradient(135deg, #527b38, #304d2c);
        box-shadow:
            0 5px 0 #20351e,
            0 9px 18px rgba(0,0,0,.28);
        transition: transform .15s, filter .15s, box-shadow .15s;
    }

    #puzzleMenuScreen button:hover {
        filter: brightness(1.18);
        transform: translateY(-2px);
    }

    #puzzleMenuScreen button:active {
        transform: translateY(3px);
        box-shadow: 0 2px 0 #20351e;
    }

    #dailyPuzzleButton {
        background: linear-gradient(135deg, #b18b3e, #806027) !important;
        box-shadow: 0 5px 0 #533d1b, 0 9px 18px rgba(0,0,0,.28) !important;
    }

    #infinitePuzzleButton {
        background: linear-gradient(135deg, #527fba, #304e7c) !important;
        box-shadow: 0 5px 0 #203653, 0 9px 18px rgba(0,0,0,.28) !important;
    }

    #puzzleMenuBack {
        background: linear-gradient(135deg, #494b49, #303230) !important;
        box-shadow: 0 5px 0 #202120, 0 9px 18px rgba(0,0,0,.28) !important;
    }

    #puzzleGameScreen {
        background: linear-gradient(145deg, #252923, #191c19);
        border: 1px solid rgba(190,164,93,.25);
        border-radius: 18px;
        box-shadow: 0 12px 35px rgba(0,0,0,.3);
    }

    #puzzleGameScreen h2 {
        color: #f0d58a;
        margin-bottom: 2px;
    }

    #puzzleStatus {
        color: #e1e4d9;
        text-align: center;
        max-width: 440px;
        line-height: 1.5;
    }

    #puzzleGameScreen #puzzleControls button,
    #puzzleBackButton {
        border: 1px solid rgba(255,255,255,.15);
        border-radius: 11px;
        padding: 12px 20px;
        color: white;
        font-weight: bold;
        background: linear-gradient(135deg, #527b38, #304d2c);
        box-shadow: 0 4px 0 #20351e;
    }

    #puzzleGameScreen #puzzleBoard {
        border: 5px solid #343a30;
        border-radius: 7px;
        overflow: hidden;
        box-shadow: 0 12px 30px rgba(0,0,0,.4);
    }
`;

document.head.appendChild(puzzleUpgradeStyle);

/* =========================================================
   ROYAL SUCCESSION — NO-MOVE RULE
   ========================================================= */

function hasAnyAvailableAction(source, color) {
    return (
        getLegalMoves(source, color).length > 0 ||
        getLegalSmashes(source, color).length > 0
    );
}

function resolveNoMoveSuccession(color) {
    if (hasAnyAvailableAction(board, color)) {
        return "has-moves";
    }

    const oldKing = getKing(board, color);

    if (oldKing !== -1) {
        board[oldKing] = null;
    }

    const succeeded = performSuccession(board, color);

    if (!succeeded) {
        endGame(
            opponent(color),
            `${color === "w" ? "White" : "Black"} has no available moves or pieces to succeed the King.`
        );

        return "game-over";
    }

    addHistory(
        `${color === "w" ? "White" : "Black"} had no available moves. Royal Succession took place.`
    );

    renderBoard();
    updateUI();

    if (!hasAnyAvailableAction(board, color)) {
        endGame(
            opponent(color),
            `${color === "w" ? "White" : "Black"} could not continue after Royal Succession.`
        );

        return "game-over";
    }

    statusText.textContent =
        `${color === "w" ? "White" : "Black"} has a new King!`;

    return "succeeded";
}

/* -------------------- UPDATED TURN CONTROL -------------------- */

finishTurn = function() {
    const previousTurn = currentTurn;

    decrementCooldowns(board, previousTurn);
    currentTurn = opponent(currentTurn);

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    if (countPieces(board, currentTurn) === 0) {
        endGame(
            opponent(currentTurn),
            "The opposing side has no pieces remaining."
        );

        return;
    }

    const successionResult = resolveNoMoveSuccession(currentTurn);

    if (successionResult === "game-over") return;

    renderBoard();
    updateUI();

    if (passPlayTimerEnabled) {
        updateClockUI();
    }

    if (gameMode === "ai" && currentTurn === "b" && !gameOver) {
        setTimeout(makeAIMove, 450);
    }
};

/* -------------------- UPDATED AI NO-MOVE CHECK -------------------- */

const originalMakeAIMove = makeAIMove;

makeAIMove = function() {
    if (gameOver || currentTurn !== "b" || aiThinking) return;

    if (!hasAnyAvailableAction(board, "b")) {
        const result = resolveNoMoveSuccession("b");

        if (result === "succeeded") {
            setTimeout(makeAIMove, 450);
        }

        return;
    }

    originalMakeAIMove();
};

/* -------------------- FINAL SETUP -------------------- */

puzzleMenuScreen.style.display = "none";
puzzleGameScreen.style.display = "none";

console.log("Chess2 complete integrated script loaded.");


/* =========================================================
   CHESS2 ONLINE MULTIPLAYER + ACCOUNTS + CLOUD SAVES
   Add this section to the VERY BOTTOM of script.js
   ========================================================= */

let onlineUser = null;
let onlineRoom = null;
let onlineColor = null;
let onlineChannel = null;
let onlineBusy = false;

/* -------------------- ONLINE UI -------------------- */

const onlineStyle = document.createElement("style");

onlineStyle.textContent = `
#onlineMenu {
    display:flex;
    flex-direction:column;
    gap:12px;
    width:min(100%,420px);
    margin:18px auto;
    padding:18px;
    background:#262421;
    color:white;
    border:1px solid #81b64c;
    border-radius:16px;
}
#onlineMenu input {
    width:100%;
    box-sizing:border-box;
    padding:13px;
    border-radius:8px;
    border:1px solid #777;
    background:#383630;
    color:white;
    font-size:16px;
}
#onlineMenu button {
    padding:13px;
    border:0;
    border-radius:9px;
    background:#81b64c;
    color:#17200f;
    font-weight:bold;
    cursor:pointer;
}
#onlineMenu button.secondary {
    background:#454640;
    color:white;
}
#onlineStatus {
    min-height:22px;
    color:#d9d9d9;
    text-align:center;
}
#onlineRoomCode {
    font-size:25px;
    letter-spacing:4px;
    text-align:center;
    color:#f0d58a;
    font-weight:bold;
}
`;

document.head.appendChild(onlineStyle);

const onlineMenu = document.createElement("section");

onlineMenu.id = "onlineMenu";

onlineMenu.innerHTML = `
    <h2>🌐 Chess2 Online</h2>

    <div id="onlineAccountArea">
        <input id="onlineEmail" type="email"
            placeholder="Email address" autocomplete="email">

        <input id="onlinePassword" type="password"
            placeholder="Password" autocomplete="current-password">

        <input id="onlineUsername" type="text"
            placeholder="Username (for new accounts)">

        <button id="onlineRegister">Create Account</button>
        <button id="onlineLogin" class="secondary">Log In</button>
    </div>

    <div id="onlineLoggedIn" style="display:none">
        <p id="onlineWelcome"></p>

        <button id="createOnlineRoom">Create Online Game</button>

        <input id="joinRoomCode"
            placeholder="Enter room code"
            maxlength="8">

        <button id="joinOnlineRoom">Join Game</button>

        <div id="onlineRoomCode"></div>

        <button id="onlineSaveButton" class="secondary">
            Save Game to Cloud
        </button>

        <button id="onlineLoadButton" class="secondary">
            Load Cloud Save
        </button>

        <button id="onlineLogout" class="secondary">
            Log Out
        </button>
    </div>

    <p id="onlineStatus">Log in to play online.</p>
`;

if (homeScreen) {
    homeScreen.appendChild(onlineMenu);
}

/* -------------------- ONLINE STATUS -------------------- */

function onlineMessage(message) {
    const element = document.getElementById("onlineStatus");

    if (element) element.textContent = message;
}

/* -------------------- ACCOUNT REGISTRATION -------------------- */

document.getElementById("onlineRegister")
.addEventListener("click", async () => {
    if (onlineBusy) return;

    const email = document.getElementById("onlineEmail").value.trim();
    const password = document.getElementById("onlinePassword").value;
    const username = document.getElementById("onlineUsername").value.trim();

    if (!email || !password || !username) {
        onlineMessage("Enter your email, password and username.");
        return;
    }

    if (password.length < 8) {
        onlineMessage("Your password must have at least 8 characters.");
        return;
    }

    onlineBusy = true;
    onlineMessage("Creating your account...");

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: { username }
            }
        });

        if (error) throw error;

        if (data.session) {
            onlineUser = data.user;
            updateOnlineAccountUI();
            onlineMessage("Account created successfully!");
        } else {
            onlineMessage(
                "Account created. Check your email to confirm it, then log in."
            );
        }

    } catch (error) {
        onlineMessage(error.message);
    } finally {
        onlineBusy = false;
    }
});

/* -------------------- LOGIN -------------------- */

document.getElementById("onlineLogin")
.addEventListener("click", async () => {
    if (onlineBusy) return;

    const email = document.getElementById("onlineEmail").value.trim();
    const password = document.getElementById("onlinePassword").value;

    if (!email || !password) {
        onlineMessage("Enter your email and password.");
        return;
    }

    onlineBusy = true;
    onlineMessage("Logging in...");

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        onlineUser = data.user;

        updateOnlineAccountUI();

        onlineMessage("Welcome back!");

    } catch (error) {
        onlineMessage(error.message);
    } finally {
        onlineBusy = false;
    }
});

/* -------------------- ACCOUNT UI -------------------- */

function updateOnlineAccountUI() {
    const account = document.getElementById("onlineAccountArea");
    const loggedIn = document.getElementById("onlineLoggedIn");
    const welcome = document.getElementById("onlineWelcome");

    if (!onlineUser) {
        account.style.display = "flex";
        account.style.flexDirection = "column";
        loggedIn.style.display = "none";
        return;
    }

    account.style.display = "none";
    loggedIn.style.display = "flex";
    loggedIn.style.flexDirection = "column";
    loggedIn.style.gap = "12px";

    const username =
        onlineUser.user_metadata?.username ||
        onlineUser.email;

    welcome.textContent = `Logged in as ${username}`;
}

/* -------------------- SESSION RESTORE -------------------- */

async function restoreOnlineSession() {
    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        onlineUser = data.session?.user || null;

        updateOnlineAccountUI();

    } catch (error) {
        onlineMessage("Session error: " + error.message);
    }
}

restoreOnlineSession();

supabaseClient.auth.onAuthStateChange((event, session) => {
    onlineUser = session?.user || null;
    updateOnlineAccountUI();
});

/* -------------------- ROOM CLEANUP -------------------- */

function stopOnlineListener() {
    if (onlineChannel) {
        supabaseClient.removeChannel(onlineChannel);
        onlineChannel = null;
    }
}

function leaveOnlineRoom() {
    stopOnlineListener();

    onlineRoom = null;
    onlineColor = null;

    onlineMessage("You left the online game.");
}

/* -------------------- START ONLINE BOARD -------------------- */

function startOnlineBoard(room, color) {
    stopClock();

    onlineRoom = room;
    onlineColor = color;

    gameMode = "online";
    passPlayTimerEnabled = false;
    clockDisplay.style.display = "none";

    board = room.board_state
        ? room.board_state.map(piece => piece ? { ...piece } : null)
        : createStartingBoard();

    currentTurn = room.current_turn || "w";

    history = Array.isArray(room.move_history)
        ? [...room.move_history]
        : [];

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;
    pendingPromotion = null;
    gameOver = false;
    aiThinking = false;
    lastMove = null;

    hideMessage();

    if (promotionModal) {
        promotionModal.classList.add("hidden");
        promotionModal.style.display = "none";
    }

    if (resignModal) {
        resignModal.classList.add("hidden");
        resignModal.style.display = "none";
    }

    if (moveHistory) {
        moveHistory.innerHTML = "";
    }

    showScreen(gameScreen);
    setGameTab("board");

    renderBoard();
    updateUI();

    addHistory(
        `Online game started. You are ${color === "w" ? "White" : "Black"}.`
    );

    onlineMessage(
        `Connected! You are playing as ${color === "w" ? "White" : "Black"}.`
    );
}

/* -------------------- CREATE ROOM -------------------- */

document.getElementById("createOnlineRoom")
.addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }

    if (onlineBusy) return;

    onlineBusy = true;
    onlineMessage("Creating your room...");

    try {
        const roomCode = Math.random()
            .toString(36)
            .substring(2, 8)
            .toUpperCase();

        const { data, error } = await supabaseClient
            .from("game_rooms")
            .insert({
                room_code: roomCode,
                host_id: onlineUser.id,
                guest_id: null,
                status: "waiting",
                board_state: createStartingBoard(),
                current_turn: "w",
                move_history: [],
                updated_by: onlineUser.id
            })
            .select()
            .single();

        if (error) throw error;

        onlineRoom = data;
        onlineColor = "w";

        document.getElementById("onlineRoomCode").textContent =
            `ROOM: ${roomCode}`;

        onlineMessage("Waiting for another player to join...");

        listenToOnlineRoom();

    } catch (error) {
        onlineMessage("Could not create room: " + error.message);
    } finally {
        onlineBusy = false;
    }
});

/* -------------------- JOIN ROOM -------------------- */

document.getElementById("joinOnlineRoom")
.addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }

    if (onlineBusy) return;

    const code = document.getElementById("joinRoomCode")
        .value.trim().toUpperCase();

    if (!code) {
        onlineMessage("Enter a room code.");
        return;
    }

    onlineBusy = true;
    onlineMessage("Joining room...");

    try {
        const { data, error } = await supabaseClient.rpc(
            "join_game_room",
            { p_room_code: code }
        );

        if (error) throw error;

        const room = Array.isArray(data) ? data[0] : data;

        if (!room) throw new Error("Room not found.");

        onlineRoom = room;
        onlineColor = "b";

        startOnlineBoard(room, "b");

        listenToOnlineRoom();

    } catch (error) {
        onlineMessage("Could not join: " + error.message);
    } finally {
        onlineBusy = false;
    }
});

/* -------------------- REAL-TIME ROOM LISTENER -------------------- */

function listenToOnlineRoom() {
    if (!onlineRoom || !onlineUser) return;

    stopOnlineListener();

    const roomId = onlineRoom.id;

    onlineChannel = supabaseClient
        .channel("chess2-room-" + roomId)

        .on(
            "postgres_changes",
            {
                event: "UPDATE",
                schema: "public",
                table: "game_rooms",
                filter: `id=eq.${roomId}`
            },
            payload => {
                const room = payload.new;

                if (!room) return;

                onlineRoom = room;

                // Host begins playing when the guest joins.
                if (
                    room.status === "playing" &&
                    gameMode !== "online"
                ) {
                    onlineColor =
                        room.host_id === onlineUser.id ? "w" : "b";

                    startOnlineBoard(room, onlineColor);
                    return;
                }

                // Ignore our own database updates.
                if (room.updated_by === onlineUser.id) return;

                if (room.status === "finished") {
                    gameOver = true;
                    stopClock();
                    onlineMessage("The online game has finished.");
                    return;
                }

                if (room.status !== "playing") return;

                if (gameMode !== "online") return;

                board = room.board_state.map(
                    piece => piece ? { ...piece } : null
                );

                currentTurn = room.current_turn;

                history = Array.isArray(room.move_history)
                    ? [...room.move_history]
                    : [];

                selectedSquare = null;
                legalMoves = [];
                chainContinuation = null;

                if (moveHistory) {
                    moveHistory.innerHTML = "";
                }

                renderBoard();
                updateUI();

                onlineMessage("Opponent's move received.");
            }
        )
        .subscribe(status => {
            if (status === "SUBSCRIBED") {
                onlineMessage("Connected to online room.");
            }

            if (status === "CHANNEL_ERROR") {
                onlineMessage("Connection problem. Check your internet.");
            }
        });
}

/* -------------------- SYNCHRONISE MOVES -------------------- */

async function syncOnlineRoom() {
    if (
        gameMode !== "online" ||
        !onlineRoom ||
        !onlineUser ||
        !onlineColor
    ) return;

    try {
        const { error } = await supabaseClient
            .from("game_rooms")
            .update({
                board_state: board,
                current_turn: currentTurn,
                move_history: history,
                updated_by: onlineUser.id,
                updated_at: new Date().toISOString(),
                status: gameOver ? "finished" : "playing"
            })
            .eq("id", onlineRoom.id);

        if (error) {
            onlineMessage("Move sync failed: " + error.message);
        }

    } catch (error) {
        onlineMessage("Connection error while syncing.");
    }
}

/* -------------------- ONLINE MOVE PERMISSION -------------------- */

const originalOnlineSelectSquare = selectSquare;

selectSquare = function(index) {
    if (gameMode === "online") {
        if (currentTurn !== onlineColor) {
            onlineMessage("Wait for your opponent's move.");
            return;
        }

        if (gameOver) return;
    }

    originalOnlineSelectSquare(index);
};

/* -------------------- SYNC AFTER EACH TURN -------------------- */

const originalOnlineFinishTurn = finishTurn;

finishTurn = function() {
    originalOnlineFinishTurn();

    if (gameMode === "online") {
        syncOnlineRoom();
    }
};

/* -------------------- SYNC GAME END -------------------- */

const originalOnlineEndGame = endGame;

endGame = function(winner, reason) {
    originalOnlineEndGame(winner, reason);

    if (gameMode === "online") {
        syncOnlineRoom();
    }
};

/* -------------------- CLOUD SAVE -------------------- */

document.getElementById("onlineSaveButton")
.addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }

    if (!board.length) {
        onlineMessage("There is no game to save.");
        return;
    }

    try {
        onlineMessage("Saving your game...");

        const saveData = {
            board_state: board,
            current_turn: currentTurn,
            move_history: history,
            game_mode: gameMode,
            saved_at: new Date().toISOString()
        };

        const { error } = await supabaseClient
            .from("player_saves")
            .upsert({
                user_id: onlineUser.id,
                save_data: saveData,
                updated_at: new Date().toISOString()
            });

        if (error) throw error;

        onlineMessage("Game saved to the cloud!");

    } catch (error) {
        onlineMessage("Save failed: " + error.message);
    }
});

/* -------------------- CLOUD LOAD -------------------- */

document.getElementById("onlineLoadButton")
.addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }

    try {
        onlineMessage("Loading cloud save...");

        const { data, error } = await supabaseClient
            .from("player_saves")
            .select("save_data")
            .eq("user_id", onlineUser.id)
            .maybeSingle();

        if (error) throw error;

        if (!data || !data.save_data) {
            onlineMessage("No cloud save found.");
            return;
        }

        const save = data.save_data;

        if (
            !Array.isArray(save.board_state) ||
            save.board_state.length !== 64
        ) {
            throw new Error("The saved board is invalid.");
        }

        leaveOnlineRoom();

        stopClock();

        board = save.board_state.map(
            piece => piece ? { ...piece } : null
        );

        currentTurn = save.current_turn === "b" ? "b" : "w";

        history = Array.isArray(save.move_history)
            ? save.move_history
            : [];

        gameMode = "pass";
        gameOver = false;
        selectedSquare = null;
        legalMoves = [];
        chainContinuation = null;
        lastMove = null;

        if (moveHistory) {
            moveHistory.innerHTML = "";
        }

        showScreen(gameScreen);
        setGameTab("board");

        renderBoard();
        updateUI();

        onlineMessage("Cloud save loaded!");

    } catch (error) {
        onlineMessage("Load failed: " + error.message);
    }
});

/* -------------------- LOGOUT -------------------- */

document.getElementById("onlineLogout")
.addEventListener("click", async () => {
    try {
        leaveOnlineRoom();

        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        onlineUser = null;
        updateOnlineAccountUI();

        onlineMessage("You have logged out.");

    } catch (error) {
        onlineMessage("Logout failed: " + error.message);
    }
});

/* -------------------- ONLINE LEAVE BUTTON -------------------- */

if (leaveGameButton) {
    leaveGameButton.addEventListener("click", () => {
        if (gameMode === "online") {
            leaveOnlineRoom();
        }
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
        if (gameMode === "online") {
            leaveOnlineRoom();
        }
    });
}

console.log("Chess2 online multiplayer system loaded.");

/* =========================================================
   CHESS2 — AUTOMATIC ACCOUNT DATA & ELO SAVING
   Persistent ELO, wins, losses and games played
   Saves automatically to Supabase user metadata
   ========================================================= */

let chess2Profile = {
    elo: 1000,
    wins: 0,
    losses: 0,
    gamesPlayed: 0
};

let chess2ProfileLoaded = false;
let chess2ProfileSaving = false;
let chess2SaveQueued = false;

/* -------------------- LOAD ACCOUNT DATA -------------------- */

async function loadChess2Profile(user) {
    if (!user) {
        chess2ProfileLoaded = false;
        return;
    }

    try {
        const metadata = user.user_metadata || {};

        chess2Profile = {
            elo: Number.isFinite(Number(metadata.chess2_elo))
                ? Number(metadata.chess2_elo)
                : 1000,

            wins: Number.isFinite(Number(metadata.chess2_wins))
                ? Number(metadata.chess2_wins)
                : 0,

            losses: Number.isFinite(Number(metadata.chess2_losses))
                ? Number(metadata.chess2_losses)
                : 0,

            gamesPlayed: Number.isFinite(Number(metadata.chess2_games))
                ? Number(metadata.chess2_games)
                : 0
        };

        playerRating = chess2Profile.elo;
        chess2ProfileLoaded = true;

        updateChess2ProfileUI();

        onlineMessage("Account statistics loaded successfully.");

    } catch (error) {
        console.error("Chess2 profile loading failed:", error);
    }
}

/* -------------------- AUTOMATIC CLOUD SAVING -------------------- */

async function saveChess2Profile() {
    if (!onlineUser || !chess2ProfileLoaded) return;

    if (chess2ProfileSaving) {
        chess2SaveQueued = true;
        return;
    }

    chess2ProfileSaving = true;

    try {
        do {
            chess2SaveQueued = false;

            const profileData = {
                chess2_elo: chess2Profile.elo,
                chess2_wins: chess2Profile.wins,
                chess2_losses: chess2Profile.losses,
                chess2_games: chess2Profile.gamesPlayed
            };

            const { data, error } =
                await supabaseClient.auth.updateUser({
                    data: profileData
                });

            if (error) throw error;

            if (data.user) {
                onlineUser = data.user;
            }

        } while (chess2SaveQueued);

        onlineMessage("Account statistics automatically saved.");

    } catch (error) {
        console.error("Chess2 automatic save failed:", error);
        onlineMessage("Automatic save failed. Check your connection.");
    } finally {
        chess2ProfileSaving = false;

        if (chess2SaveQueued) {
            saveChess2Profile();
        }
    }
}

/* -------------------- PROFILE DISPLAY -------------------- */

const chess2ProfileDisplay = document.createElement("div");

chess2ProfileDisplay.id = "chess2ProfileDisplay";

chess2ProfileDisplay.style.cssText = `
    display:none;
    padding:15px;
    margin-top:10px;
    background:#302e2b;
    border:1px solid #81b64c;
    border-radius:12px;
    color:white;
    text-align:center;
    line-height:1.8;
`;

chess2ProfileDisplay.innerHTML = `
    <h3 style="color:#f0d58a;margin:0 0 8px">
        ♛ Your Chess2 Profile
    </h3>

    <div id="chess2ProfileElo">ELO: 1000</div>
    <div id="chess2ProfileWins">Wins: 0</div>
    <div id="chess2ProfileLosses">Losses: 0</div>
    <div id="chess2ProfileGames">Games played: 0</div>

    <small style="color:#9bc66a">
        Automatically saved to your account
    </small>
`;

const onlineLoggedInArea =
    document.getElementById("onlineLoggedIn");

if (onlineLoggedInArea) {
    onlineLoggedInArea.appendChild(chess2ProfileDisplay);
}

function updateChess2ProfileUI() {
    document.getElementById("chess2ProfileElo").textContent =
        `ELO: ${chess2Profile.elo}`;

    document.getElementById("chess2ProfileWins").textContent =
        `Wins: ${chess2Profile.wins}`;

    document.getElementById("chess2ProfileLosses").textContent =
        `Losses: ${chess2Profile.losses}`;

    document.getElementById("chess2ProfileGames").textContent =
        `Games played: ${chess2Profile.gamesPlayed}`;

    chess2ProfileDisplay.style.display =
        onlineUser ? "block" : "none";
}

/* -------------------- LOAD PROFILE ON LOGIN -------------------- */

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
        loadChess2Profile(session.user);
    } else {
        chess2ProfileLoaded = false;

        chess2ProfileDisplay.style.display = "none";

        chess2Profile = {
            elo: 1000,
            wins: 0,
            losses: 0,
            gamesPlayed: 0
        };
    }
});

/* -------------------- AUTOMATIC GAME STATISTICS -------------------- */

// Preserve the original ELO calculation.
const chess2OriginalRatingUpdate = updatePlayerRating;

updatePlayerRating = function(playerWon) {

    // Keep the original rating calculation.
    chess2OriginalRatingUpdate(playerWon);

    // Update persistent account statistics.
    chess2Profile.elo = playerRating;

    chess2Profile.gamesPlayed++;

    if (playerWon) {
        chess2Profile.wins++;
    } else {
        chess2Profile.losses++;
    }

    updateChess2ProfileUI();

    // Automatically save everything.
    saveChess2Profile();
};

/* -------------------- INITIAL PROFILE RESTORE -------------------- */

// Handles accounts already logged in when the game loads.
(async function initialiseChess2Profile() {
    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        if (data.session?.user) {
            await loadChess2Profile(data.session.user);
        }

    } catch (error) {
        console.error(
            "Could not restore Chess2 account statistics:",
            error
        );
    }
})();

console.log(
    "Chess2 automatic account saving and persistent ELO loaded."
);
/* =========================================================
   CHESS2 — RANDOM ONLINE MATCHMAKING
   Bullet / Blitz / Rapid
   Separate ELO + Timed Online Games
   ========================================================= */

const CHESS2_MATCH_TYPES = {
    Bullet: {
        times: [
            { label: "1 Minute", base: 60, increment: 0 },
            { label: "1 + 2", base: 60, increment: 2 },
            { label: "2 Minutes", base: 120, increment: 0 }
        ],
        ratingKey: "bulletElo"
    },

    Blitz: {
        times: [
            { label: "3 Minutes", base: 180, increment: 0 },
            { label: "3 + 2", base: 180, increment: 2 },
            { label: "5 Minutes", base: 300, increment: 0 }
        ],
        ratingKey: "blitzElo"
    },

    Rapid: {
        times: [
            { label: "7 Minutes", base: 420, increment: 0 },
            { label: "7 + 2", base: 420, increment: 2 },
            { label: "10 Minutes", base: 600, increment: 0 }
        ],
        ratingKey: "rapidElo"
    }
};

/* -------------------- SEPARATE ELO RATINGS -------------------- */

let chess2CategoryRatings = {
    bulletElo: 300,
    blitzElo: 300,
    rapidElo: 300
};

let chess2CategoryLoaded = false;

let activeRandomMatch = null;
let matchmakingActive = false;
let matchmakingInterval = null;
let matchmakingStartedAt = 0;
let matchmakingSearching = false;

let onlineClockState = {
    w: 60,
    b: 60
};

let onlineClockStartedAt = null;
let onlineClockInterval = null;
let onlineClockBase = 60;
let onlineClockIncrement = 0;

/* -------------------- RATING HELPERS -------------------- */

function getCategoryRating(category) {
    const key = CHESS2_MATCH_TYPES[category]?.ratingKey;

    return key ? chess2CategoryRatings[key] : 300;
}

function updateCategoryRating(category, won, opponentRating) {
    const key = CHESS2_MATCH_TYPES[category]?.ratingKey;

    if (!key) return;

    const ownRating = chess2CategoryRatings[key];

    const expected = 1 / (
        1 + Math.pow(10, (opponentRating - ownRating) / 400)
    );

    const actual = won ? 1 : 0;

    const change = Math.round(32 * (actual - expected));

    chess2CategoryRatings[key] = Math.max(
        100,
        ownRating + change
    );

    updateCategoryRatingUI();

    saveCategoryRatings();
}

/* -------------------- AUTOMATIC RATING SAVING -------------------- */

async function saveCategoryRatings() {
    if (!onlineUser || !chess2CategoryLoaded) return;

    try {
        const { data, error } =
            await supabaseClient.auth.updateUser({
                data: {
                    chess2_bullet_elo: chess2CategoryRatings.bulletElo,
                    chess2_blitz_elo: chess2CategoryRatings.blitzElo,
                    chess2_rapid_elo: chess2CategoryRatings.rapidElo
                }
            });

        if (error) throw error;

        if (data.user) {
            onlineUser = data.user;
        }

    } catch (error) {
        console.error("Category ELO saving failed:", error);
        onlineMessage("Could not save your category ratings.");
    }
}

const previousLoadChess2Profile = loadChess2Profile;

loadChess2Profile = async function(user) {
    if (!user) {
        chess2CategoryLoaded = false;
        return;
    }

    await previousLoadChess2Profile(user);

    const metadata = user.user_metadata || {};

    chess2CategoryRatings = {
        bulletElo: Number(metadata.chess2_bullet_elo) || 300,
        blitzElo: Number(metadata.chess2_blitz_elo) || 300,
        rapidElo: Number(metadata.chess2_rapid_elo) || 300
    };

    chess2CategoryLoaded = true;

    updateCategoryRatingUI();

    // Initialise new category ratings in the account automatically.
    if (
        metadata.chess2_bullet_elo === undefined ||
        metadata.chess2_blitz_elo === undefined ||
        metadata.chess2_rapid_elo === undefined
    ) {
        saveCategoryRatings();
    }
};

/* -------------------- MATCHMAKING UI -------------------- */

const matchmakingStyle = document.createElement("style");

matchmakingStyle.textContent = `
#chess2Matchmaking {
    width:min(100%,440px);
    margin:14px auto;
    padding:18px;
    box-sizing:border-box;
    background:#262421;
    color:white;
    border:1px solid #81b64c;
    border-radius:16px;
    display:flex;
    flex-direction:column;
    gap:12px;
}

#chess2Matchmaking h2 {
    color:#f0d58a;
    text-align:center;
    margin:0;
}

#chess2Matchmaking h3 {
    margin:5px 0;
    color:#d9d9d9;
}

#chess2Matchmaking button,
#chess2Matchmaking select {
    padding:13px;
    border-radius:9px;
    border:0;
    font-weight:bold;
    font-size:15px;
    cursor:pointer;
}

#chess2Matchmaking button {
    background:#81b64c;
    color:#17200f;
}

#chess2Matchmaking button.secondary {
    background:#454640;
    color:white;
}

#chess2Matchmaking button:disabled {
    opacity:.45;
    cursor:not-allowed;
}

#chess2Matchmaking select {
    background:#383630;
    color:white;
    border:1px solid #777;
}

#chess2RatingCards {
    display:grid;
    grid-template-columns:repeat(3,1fr);
    gap:7px;
}

.chess2-rating-card {
    padding:10px 4px;
    border-radius:9px;
    background:#383630;
    text-align:center;
    font-size:12px;
}

.chess2-rating-card strong {
    display:block;
    color:#f0d58a;
    font-size:20px;
    margin-top:5px;
}

#chess2MatchStatus {
    min-height:35px;
    text-align:center;
    color:#d9d9d9;
    line-height:1.5;
}

#chess2OnlineClock {
    display:none;
    justify-content:space-around;
    gap:12px;
    padding:12px;
    margin:8px auto;
    background:#262421;
    border:1px solid #81b64c;
    border-radius:10px;
    color:white;
    font-size:19px;
    font-weight:bold;
    width:min(100%,380px);
}

.chess2-clock-active {
    color:#9bc66a;
}

.chess2-clock-expired {
    color:#ff6969;
}
`;

document.head.appendChild(matchmakingStyle);

const matchmakingMenu = document.createElement("section");

matchmakingMenu.id = "chess2Matchmaking";

matchmakingMenu.innerHTML = `
    <h2>♛ Random Matchmaking</h2>

    <div id="chess2RatingCards">
        <div class="chess2-rating-card">
            Bullet
            <strong id="bulletRating">300</strong>
        </div>

        <div class="chess2-rating-card">
            Blitz
            <strong id="blitzRating">300</strong>
        </div>

        <div class="chess2-rating-card">
            Rapid
            <strong id="rapidRating">300</strong>
        </div>
    </div>

    <h3>Choose category</h3>

    <select id="matchCategory">
        <option value="Bullet">Bullet</option>
        <option value="Blitz">Blitz</option>
        <option value="Rapid">Rapid</option>
    </select>

    <h3>Choose time control</h3>

    <select id="matchTimeControl"></select>

    <button id="findRandomMatch">
        FIND RANDOM OPPONENT
    </button>

    <button id="cancelRandomMatch" class="secondary"
        style="display:none">
        CANCEL MATCHMAKING
    </button>

    <div id="chess2MatchStatus">
        Choose your category and time control.
    </div>
`;

if (homeScreen) {
    homeScreen.appendChild(matchmakingMenu);
}

/* -------------------- RATING DISPLAY -------------------- */

function updateCategoryRatingUI() {
    const bullet = document.getElementById("bulletRating");
    const blitz = document.getElementById("blitzRating");
    const rapid = document.getElementById("rapidRating");

    if (bullet) {
        bullet.textContent = chess2CategoryRatings.bulletElo;
    }

    if (blitz) {
        blitz.textContent = chess2CategoryRatings.blitzElo;
    }

    if (rapid) {
        rapid.textContent = chess2CategoryRatings.rapidElo;
    }
}

/* -------------------- TIME CONTROL SELECTION -------------------- */

const matchCategorySelect =
    document.getElementById("matchCategory");

const matchTimeSelect =
    document.getElementById("matchTimeControl");

function updateMatchTimeOptions() {
    const category = matchCategorySelect.value;

    const settings = CHESS2_MATCH_TYPES[category];

    matchTimeSelect.innerHTML = "";

    settings.times.forEach((time, index) => {
        const option = document.createElement("option");

        option.value = String(index);
        option.textContent = time.label;

        matchTimeSelect.appendChild(option);
    });
}

matchCategorySelect.addEventListener(
    "change",
    updateMatchTimeOptions
);

updateMatchTimeOptions();

function matchmakingMessage(message) {
    const element = document.getElementById("chess2MatchStatus");

    if (element) element.textContent = message;
}

/* -------------------- MATCHMAKING CLEANUP -------------------- */

function stopMatchmakingSearch() {
    matchmakingActive = false;
    matchmakingSearching = false;

    if (matchmakingInterval !== null) {
        clearInterval(matchmakingInterval);
        matchmakingInterval = null;
    }

    const findButton = document.getElementById("findRandomMatch");
    const cancelButton = document.getElementById("cancelRandomMatch");

    if (findButton) findButton.style.display = "block";
    if (cancelButton) cancelButton.style.display = "none";
}

async function cancelRandomMatch() {
    stopMatchmakingSearch();

    if (onlineUser) {
        try {
            await supabaseClient
                .from("matchmaking_queue")
                .delete()
                .eq("user_id", onlineUser.id)
                .eq("status", "waiting");
        } catch (error) {
            console.error("Queue cancellation failed:", error);
        }
    }

    matchmakingMessage("Matchmaking cancelled.");
}

/* -------------------- CREATE RANDOM MATCH ROOM -------------------- */

async function createRandomMatchRoom() {
    const category = activeRandomMatch.category;
    const time = activeRandomMatch.time;

    const roomCode = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    const initialClock = {
        w: time.base,
        b: time.base
    };

    const { data, error } = await supabaseClient
        .from("game_rooms")
        .insert({
            room_code: roomCode,
            host_id: onlineUser.id,
            guest_id: null,
            status: "waiting",
            board_state: createStartingBoard(),
            current_turn: "w",
            move_history: [],
            updated_by: onlineUser.id,
            white_username: onlineUser.user_metadata?.username || onlineUser.email?.split("@")[0] || "White",

            category: category,
            time_control: time.label,
            base_seconds: time.base,
            increment_seconds: time.increment,
            clock_state: initialClock,
            turn_started_at: new Date().toISOString(),

            white_rating: getCategoryRating(category),
            black_rating: null
        })
        .select()
        .single();

    if (error) throw error;

    onlineRoom = data;
    onlineColor = "w";

    activeRandomMatch.roomCode = roomCode;
    activeRandomMatch.roomId = data.id;
    activeRandomMatch.opponentRating = null;

    const { error: queueError } = await supabaseClient
        .from("matchmaking_queue")
        .insert({
            user_id: onlineUser.id,
            room_code: roomCode,
            category: category,
            time_control: time.label,
            rating: getCategoryRating(category),
            status: "waiting"
        });

    if (queueError) {
        await supabaseClient
            .from("game_rooms")
            .delete()
            .eq("id", data.id);

        throw queueError;
    }

    listenToOnlineRoom();

    matchmakingMessage(
        `Searching for a ${category} opponent... Your ELO: ` +
        getCategoryRating(category)
    );
}

/* -------------------- JOIN MATCH FOUND -------------------- */

async function joinRandomMatch(queueEntry) {
    if (!matchmakingActive || matchmakingSearching) return;

    matchmakingSearching = true;

    try {
        const { data: claimed, error: claimError } =
            await supabaseClient
                .from("matchmaking_queue")
                .update({
                    status: "claimed",
                    matched_user_id: onlineUser.id,
                    matched_rating: getCategoryRating(
                        activeRandomMatch.category
                    )
                })
                .eq("id", queueEntry.id)
                .eq("status", "waiting")
                .select()
                .maybeSingle();

        if (claimError) throw claimError;

        if (!claimed) {
            matchmakingSearching = false;
            return;
        }

        const { data, error } = await supabaseClient.rpc(
            "join_game_room",
            {
                p_room_code: queueEntry.room_code
            }
        );

        if (error) throw error;

        const room = Array.isArray(data) ? data[0] : data;

        if (!room) throw new Error("Could not join the room.");

        activeRandomMatch.roomCode = queueEntry.room_code;
        activeRandomMatch.roomId = room.id;
        activeRandomMatch.opponentRating = queueEntry.rating;

        onlineColor = "b";
        onlineRoom = room;

        // Save the second player's rating and initial clock data.
        const { data: updatedRoom, error: updateError } =
            await supabaseClient
                .from("game_rooms")
                .update({
                    black_rating: getCategoryRating(
                        activeRandomMatch.category
                    ),
                    black_username: onlineUser.user_metadata?.username || onlineUser.email?.split("@")[0] || "Black",
                    updated_by: onlineUser.id
                })
                .eq("id", room.id)
                .select()
                .single();

        if (updateError) throw updateError;

        onlineRoom = updatedRoom;

        stopMatchmakingSearch();

        startOnlineBoard(updatedRoom, "b");

        startMatchClock(updatedRoom);

        listenToOnlineRoom();

    } catch (error) {
        console.error("Match joining failed:", error);

        matchmakingMessage(
            "Could not join that match. Searching again..."
        );

        matchmakingSearching = false;
    }
}

/* -------------------- SEARCH FOR OPPONENT -------------------- */

async function searchForRandomOpponent() {
    if (!matchmakingActive || matchmakingSearching) return;

    if (Date.now() - matchmakingStartedAt >= 60000) {
        await cancelRandomMatch();

        matchmakingMessage(
            "Matchmaking cancelled — No players found."
        );

        return;
    }

    matchmakingSearching = true;

    try {
        const category = activeRandomMatch.category;
        const rating = getCategoryRating(category);

        // Search within 200 ELO of the current rating.
        const { data, error } = await supabaseClient
            .from("matchmaking_queue")
            .select("*")
            .eq("category", category)
            .eq("time_control", activeRandomMatch.time.label)
            .eq("status", "waiting")
            .neq("user_id", onlineUser.id)
            .gte("rating", Math.max(100, rating - 200))
            .lte("rating", rating + 200)
            .order("created_at", { ascending: true })
            .limit(10);

        if (error) throw error;

        matchmakingSearching = false;

        if (data && data.length) {
            await joinRandomMatch(data[0]);
            return;
        }

        matchmakingMessage(
            `Searching for a ${category} opponent... ` +
            `Your ELO: ${rating}`
        );

    } catch (error) {
        matchmakingSearching = false;

        console.error("Matchmaking search failed:", error);

        matchmakingMessage(
            "Connection problem while searching for opponents."
        );
    }
}

/* -------------------- START MATCHMAKING -------------------- */

async function startRandomMatchmaking() {
    if (!onlineUser) {
        matchmakingMessage("Log in before searching for opponents.");
        return;
    }

    if (!chess2CategoryLoaded) {
        matchmakingMessage("Your account ratings are still loading.");
        return;
    }

    if (matchmakingActive || onlineBusy) return;

    const category = matchCategorySelect.value;
    const timeIndex = Number(matchTimeSelect.value);

    const time = CHESS2_MATCH_TYPES[category]?.times[timeIndex];

    if (!time) return;

    if (gameMode === "online" && onlineRoom) {
        matchmakingMessage("Leave your current online game first.");
        return;
    }

    onlineBusy = true;

    activeRandomMatch = {
        category,
        time,
        opponentRating: null,
        resultRecorded: false,
        roomId: null,
        roomCode: null
    };

    matchmakingActive = true;
    matchmakingStartedAt = Date.now();

    document.getElementById("findRandomMatch").style.display = "none";
    document.getElementById("cancelRandomMatch").style.display = "block";

    matchmakingMessage("Entering matchmaking...");

    try {
        await createRandomMatchRoom();

        // Check the queue immediately and then every 2 seconds.
        await searchForRandomOpponent();

        if (matchmakingActive) {
            matchmakingInterval = setInterval(
                searchForRandomOpponent,
                2000
            );
        }

    } catch (error) {
        console.error("Could not start matchmaking:", error);

        stopMatchmakingSearch();

        matchmakingMessage(
            "Could not enter matchmaking: " + error.message
        );

    } finally {
        onlineBusy = false;
    }
}

document.getElementById("findRandomMatch")
    .addEventListener("click", startRandomMatchmaking);

document.getElementById("cancelRandomMatch")
    .addEventListener("click", cancelRandomMatch);

/* -------------------- MATCH CLOCK -------------------- */

const onlineClockDisplay = document.createElement("div");

onlineClockDisplay.id = "chess2OnlineClock";

onlineClockDisplay.innerHTML = `
    <span id="onlineWhiteClock">White 1:00</span>
    <span id="onlineBlackClock">Black 1:00</span>
`;

if (gameScreen) {
    gameScreen.appendChild(onlineClockDisplay);
}

function stopMatchClock() {
    if (onlineClockInterval !== null) {
        clearInterval(onlineClockInterval);
        onlineClockInterval = null;
    }
}

function startMatchClock(room) {
    stopMatchClock();

    if (!activeRandomMatch) return;

    onlineClockBase = activeRandomMatch.time.base;
    onlineClockIncrement = activeRandomMatch.time.increment;

    onlineClockState = room.clock_state
        ? { ...room.clock_state }
        : {
            w: onlineClockBase,
            b: onlineClockBase
        };

    onlineClockStartedAt =
        room.turn_started_at || new Date().toISOString();

    onlineClockDisplay.style.display = "flex";

    updateMatchClockUI();

    onlineClockInterval = setInterval(() => {
        if (
            gameOver ||
            gameMode !== "online" ||
            !activeRandomMatch
        ) {
            stopMatchClock();
            return;
        }

        const elapsed = Math.max(
            0,
            (Date.now() - Date.parse(onlineClockStartedAt)) / 1000
        );

        const remaining = Math.max(
            0,
            onlineClockState[currentTurn] - elapsed
        );

        updateMatchClockUI();

        if (remaining <= 0) {
            stopMatchClock();

            if (currentTurn === onlineColor) {
                endGame(
                    opponent(currentTurn),
                    "You ran out of time."
                );
            } else {
                endGame(
                    onlineColor,
                    "Your opponent ran out of time."
                );
            }
        }
    }, 200);
}

function updateMatchClockUI() {
    const white = document.getElementById("onlineWhiteClock");
    const black = document.getElementById("onlineBlackClock");

    if (!white || !black || !activeRandomMatch) return;

    const elapsed = onlineClockStartedAt
        ? Math.max(
            0,
            (Date.now() - Date.parse(onlineClockStartedAt)) / 1000
        )
        : 0;

    const whiteTime = Math.max(
        0,
        onlineClockState.w - (currentTurn === "w" ? elapsed : 0)
    );

    const blackTime = Math.max(
        0,
        onlineClockState.b - (currentTurn === "b" ? elapsed : 0)
    );

    white.textContent = `White ${formatClock(whiteTime)}`;
    black.textContent = `Black ${formatClock(blackTime)}`;

    white.classList.toggle(
        "chess2-clock-active",
        currentTurn === "w"
    );

    black.classList.toggle(
        "chess2-clock-active",
        currentTurn === "b"
    );
}

/* -------------------- START HOST GAME AUTOMATICALLY -------------------- */

const previousStartOnlineBoard = startOnlineBoard;

startOnlineBoard = function(room, color) {
    previousStartOnlineBoard(room, color);

    if (activeRandomMatch) {
        onlineClockBase = activeRandomMatch.time.base;
        onlineClockIncrement = activeRandomMatch.time.increment;

        onlineClockState = room.clock_state
            ? { ...room.clock_state }
            : {
                w: onlineClockBase,
                b: onlineClockBase
            };

        onlineClockStartedAt =
            room.turn_started_at || new Date().toISOString();

        startMatchClock(room);

        stopMatchmakingSearch();

        matchmakingMessage(
            `Match found! ${activeRandomMatch.category} ` +
            `(${activeRandomMatch.time.label}).`
        );
    }
};

/* -------------------- SYNCHRONISE MATCH CLOCKS -------------------- */

const previousSyncOnlineRoom = syncOnlineRoom;

syncOnlineRoom = async function() {
    if (!activeRandomMatch || !onlineRoom || !onlineUser) {
        return previousSyncOnlineRoom();
    }

    const now = Date.now();

    const elapsed = onlineClockStartedAt
        ? Math.max(
            0,
            (now - Date.parse(onlineClockStartedAt)) / 1000
        )
        : 0;

    onlineClockState[currentTurn === "w" ? "b" : "w"] =
        Math.max(
            0,
            onlineClockState[currentTurn === "w" ? "b" : "w"]
        );

    // The player who just moved receives their increment.
    // The previous turn is recorded by the finishTurn wrapper below.

    onlineClockStartedAt = new Date(now).toISOString();

    try {
        const { error } = await supabaseClient
            .from("game_rooms")
            .update({
                board_state: board,
                current_turn: currentTurn,
                move_history: history,
                updated_by: onlineUser.id,
                status: gameOver ? "finished" : "playing",
                clock_state: onlineClockState,
                turn_started_at: onlineClockStartedAt
            })
            .eq("id", onlineRoom.id);

        if (error) throw error;

    } catch (error) {
        console.error("Online clock synchronisation failed:", error);
        onlineMessage("Could not synchronise the online clock.");
    }
};

/* -------------------- ADD TIME AFTER EACH MOVE -------------------- */

const previousMatchFinishTurn = finishTurn;

finishTurn = function() {
    const movingColor = currentTurn;

    previousMatchFinishTurn();

    if (
        gameMode === "online" &&
        activeRandomMatch &&
        !gameOver
    ) {
        const elapsed = onlineClockStartedAt
            ? Math.max(
                0,
                (Date.now() - Date.parse(onlineClockStartedAt)) / 1000
            )
            : 0;

        onlineClockState[movingColor] = Math.max(
            0,
            onlineClockState[movingColor] - elapsed
        ) + onlineClockIncrement;

        onlineClockStartedAt = new Date().toISOString();

        updateMatchClockUI();

        syncOnlineRoom();
    }
};

/* -------------------- RECEIVE OPPONENT'S CLOCK -------------------- */

const previousMatchRoomListener = listenToOnlineRoom;

listenToOnlineRoom = function() {
    previousMatchRoomListener();

    // The existing realtime subscription is preserved.
};

// Add a separate listener for authoritative room clock changes.
let matchmakingClockChannel = null;

function listenToMatchClock() {
    if (!onlineRoom) return;

    if (matchmakingClockChannel) {
        supabaseClient.removeChannel(matchmakingClockChannel);
    }

    matchmakingClockChannel = supabaseClient
        .channel("chess2-clock-" + onlineRoom.id)
        .on(
            "postgres_changes",
            {
                event: "UPDATE",
                schema: "public",
                table: "game_rooms",
                filter: `id=eq.${onlineRoom.id}`
            },
            payload => {
                const room = payload.new;

                if (!room || room.updated_by === onlineUser?.id) {
                    return;
                }

                if (room.clock_state) {
                    onlineClockState = { ...room.clock_state };
                }

                if (room.turn_started_at) {
                    onlineClockStartedAt = room.turn_started_at;
                }

                updateMatchClockUI();
            }
        )
        .subscribe();
}

/* -------------------- CONNECT CLOCK LISTENER -------------------- */

const previousMatchStartOnlineBoard = startOnlineBoard;

startOnlineBoard = function(room, color) {
    previousMatchStartOnlineBoard(room, color);

    if (activeRandomMatch) {
        listenToMatchClock();
    }
};

/* -------------------- AUTOMATIC CATEGORY ELO RESULT -------------------- */

const previousMatchEndGame = endGame;

endGame = function(winner, reason) {
    const isRandomRatedGame =
        gameMode === "online" &&
        activeRandomMatch &&
        !activeRandomMatch.resultRecorded;

    previousMatchEndGame(winner, reason);

    if (!isRandomRatedGame) return;

    activeRandomMatch.resultRecorded = true;

    stopMatchClock();

    onlineClockDisplay.style.display = "none";

    const won = winner === onlineColor;

    const opponentRating =
        Number(activeRandomMatch.opponentRating) ||
        getCategoryRating(activeRandomMatch.category);

    updateCategoryRating(
        activeRandomMatch.category,
        won,
        opponentRating
    );

    matchmakingMessage(
        `${won ? "Victory!" : "Defeat."} ` +
        `${activeRandomMatch.category} ELO: ` +
        getCategoryRating(activeRandomMatch.category)
    );

    // Remove the completed matchmaking queue entry.
    supabaseClient
        .from("matchmaking_queue")
        .delete()
        .eq("user_id", onlineUser.id)
        .then(({ error }) => {
            if (error) console.error(error);
        });
};

/* -------------------- CLEANUP WHEN LEAVING -------------------- */

const previousLeaveOnlineRoom = leaveOnlineRoom;

leaveOnlineRoom = function() {
    stopMatchClock();
    stopMatchmakingSearch();

    if (matchmakingClockChannel) {
        supabaseClient.removeChannel(matchmakingClockChannel);
        matchmakingClockChannel = null;
    }

    onlineClockDisplay.style.display = "none";

    previousLeaveOnlineRoom();

    activeRandomMatch = null;
};

/* -------------------- RESTORE CATEGORY RATINGS -------------------- */

(async function initialiseCategoryRatings() {
    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        if (data.session?.user) {
            await loadChess2Profile(data.session.user);
        }

    } catch (error) {
        console.error("Category rating initialisation failed:", error);
    }
})();

updateCategoryRatingUI();

console.log(
    "Chess2 Bullet, Blitz and Rapid matchmaking loaded."
);
/* CHESS2 MATCH CLOCK TURN CORRECTION */

finishTurn = function() {
    if (gameMode !== "online" || !activeRandomMatch) {
        originalOnlineFinishTurn();
        return;
    }

    const movingColor = currentTurn;

    const elapsed = onlineClockStartedAt
        ? Math.max(
            0,
            (Date.now() - Date.parse(onlineClockStartedAt)) / 1000
        )
        : 0;

    originalOnlineFinishTurn();

    if (gameOver) return;

    onlineClockState[movingColor] = Math.max(
        0,
        onlineClockState[movingColor] - elapsed
    ) + onlineClockIncrement;

    onlineClockStartedAt = new Date().toISOString();

    updateMatchClockUI();
    syncOnlineRoom();
};
/* =========================================================
   CHESS2 — ONLINE TURN LOCK & PLAYER USERNAMES PATCH
   ========================================================= */

let onlinePlayers = { w: "White", b: "Black" };

const patchedUpdateUI = updateUI;
updateUI = function() {
    patchedUpdateUI();
    if (gameMode === "online") {
        if (whiteLabel) {
            whiteLabel.textContent = `⬜ White (${onlinePlayers.w}${onlineColor === "w" ? " - YOU" : ""}) • Pieces: ${countPieces(board, "w")}`;
        }
        if (blackLabel) {
            blackLabel.textContent = `⬛ Black (${onlinePlayers.b}${onlineColor === "b" ? " - YOU" : ""}) • Pieces: ${countPieces(board, "b")}`;
        }
        if (turnLabel) {
            const activeUser = currentTurn === "w" ? onlinePlayers.w : onlinePlayers.b;
            turnLabel.textContent = `${currentTurn === "w" ? "White" : "Black"} (${activeUser}) ${currentTurn === onlineColor ? "— YOUR TURN" : "— Waiting"}`;
        }
    }
};

const patchedStartOnlineBoard = startOnlineBoard;
startOnlineBoard = function(room, color) {
    // Random matchmaking
    const currentUsername =
        onlineUser?.user_metadata?.username ||
        onlineUser?.email?.split("@")[0] ||
        (color === "w" ? "White" : "Black");

    onlinePlayers = {
        w: room?.white_username || (color === "w" ? currentUsername : "White"),
        b: room?.black_username || (color === "b" ? currentUsername : "Black")
    };

    patchedStartOnlineBoard(room, color);
    updateUI();
};

console.log("Chess2 online player usernames loaded."); 
/* =========================================================
   CHESS2 — REWARD SHOP
   Self-contained addition: paste at the bottom of script.js
   ========================================================= */

(function initialiseChess2RewardShop() {
    "use strict";

    if (document.getElementById("chess2RewardShop")) return;

    const STORAGE_KEY = "chess2_reward_shop_v1";

    const themes = [
        { id: "atlantic", name: "Atlantic", light: "#a9d9e8", dark: "#287c9b", piece: "#eafaff" },
        { id: "dc", name: "DC", light: "#b9c8df", dark: "#263e70", piece: "#ffffff" },
        { id: "gta6", name: "GTA6", light: "#f0a5a2", dark: "#9e354c", piece: "#fff0df" },
        { id: "marvel", name: "Marvel", light: "#e8aaa5", dark: "#a72e32", piece: "#fff5e8" },
        { id: "spongebob", name: "SpongeBob", light: "#f7e78b", dark: "#e2a72e", piece: "#fffbea" },
        { id: "evil", name: "Evil", light: "#887a9c", dark: "#292036", piece: "#eee3ff" },
        { id: "heavenly", name: "Heavenly", light: "#fff1c9", dark: "#b9a8e8", piece: "#ffffff" },
        { id: "avengers", name: "Avengers", light: "#8db8d8", dark: "#244c78", piece: "#f3faff" },
        { id: "modern", name: "Modern", light: "#eeeeee", dark: "#777777", piece: "#ffffff" },
        { id: "sky", name: "Sky", light: "#b7e3ff", dark: "#428cc7", piece: "#ffffff" }
    ];

    const cosmetics = [
        { id: "avatar_gold", name: "Golden Avatar", type: "Avatar", icon: "👑" },
        { id: "avatar_dragon", name: "Dragon Avatar", type: "Avatar", icon: "🐉" },
        { id: "avatar_knight", name: "Knight Avatar", type: "Avatar", icon: "⚔️" },
        { id: "badge_champion", name: "Champion Badge", type: "Badge", icon: "🏆" },
        { id: "badge_master", name: "Master Badge", type: "Badge", icon: "♛" },
        { id: "frame_gold", name: "Golden Frame", type: "Frame", icon: "🟨" },
        { id: "frame_fire", name: "Fire Frame", type: "Frame", icon: "🔥" },
        { id: "colour_gold", name: "Gold Username", type: "Username Colour", icon: "🟡" },
        { id: "colour_blue", name: "Electric Blue Username", type: "Username Colour", icon: "🔵" },
        { id: "title_legend", name: "The Legend", type: "Title", icon: "⭐" },
        { id: "title_chessmaster", name: "Chess Master", type: "Title", icon: "♟️" }
    ];

    const defaultData = {
        unlocked: ["theme_modern"],
        selectedTheme: "modern",
        selectedCosmetics: {}
    };

    let shopData = loadData();
    let activeCategory = "themes";
    let previewTheme = "modern";

    function loadData() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

            if (saved && typeof saved === "object") {
                return {
                    ...defaultData,
                    ...saved,
                    unlocked: Array.isArray(saved.unlocked)
                        ? saved.unlocked
                        : ["theme_modern"],
                    selectedCosmetics: saved.selectedCosmetics || {}
                };
            }
        } catch (error) {
            console.warn("Chess2 shop data could not be loaded.", error);
        }

        return { ...defaultData };
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(shopData));
        } catch (error) {
            console.warn("Chess2 shop data could not be saved.", error);
        }
    }

    function isUnlocked(id) {
        return shopData.unlocked.includes(id);
    }

    function getTheme(id) {
        return themes.find(theme => theme.id === id) || themes[8];
    }

    /* -------------------- SHOP STYLES -------------------- */

    const shopStyle = document.createElement("style");

    shopStyle.id = "chess2RewardShopStyles";

    shopStyle.textContent = `
        #chess2RewardShop {
            display: none;
            box-sizing: border-box;
            width: 100%;
            min-height: 100vh;
            padding: 22px 14px 40px;
            flex-direction: column;
            align-items: center;
            gap: 18px;
            background:
                radial-gradient(circle at top, #283c55, #111820 65%);
            color: #f5f5f5;
            font-family: inherit;
            overflow-y: auto;
        }

        #chess2RewardShop * {
            box-sizing: border-box;
        }

        .c2-shop-inner {
            width: min(100%, 950px);
            display: flex;
            flex-direction: column;
            gap: 18px;
        }

        .c2-shop-heading {
            text-align: center;
        }

        .c2-shop-heading h1 {
            margin: 4px 0 7px;
            font-size: clamp(27px, 5vw, 40px);
        }

        .c2-shop-heading p {
            color: #b9c8d8;
            margin: 0;
        }

        .c2-shop-back {
            align-self: flex-start;
        }

        .c2-shop-tabs {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 8px;
        }

        .c2-shop-tabs button,
        .c2-shop-button {
            border: 1px solid #53677d;
            border-radius: 10px;
            padding: 11px 15px;
            background: #26394d;
            color: white;
            font-weight: 700;
            cursor: pointer;
        }

        .c2-shop-tabs button.active {
            background: #e0b85b;
            border-color: #f4d58c;
            color: #1b2028;
        }

        .c2-shop-preview {
            background: #1c2a38;
            border: 1px solid #465a70;
            border-radius: 15px;
            padding: 16px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
        }

        .c2-shop-preview h2 {
            margin: 0;
        }

        .c2-preview-board {
            width: min(100%, 290px);
            aspect-ratio: 1;
            display: grid;
            grid-template-columns: repeat(8, 1fr);
            border: 5px solid #17212b;
            border-radius: 5px;
            overflow: hidden;
        }

        .c2-preview-square {
            display: grid;
            place-items: center;
            font-size: clamp(17px, 5vw, 29px);
            user-select: none;
        }

        .c2-shop-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
            gap: 12px;
        }

        .c2-shop-item {
            background: #1d2c3b;
            border: 1px solid #40566b;
            border-radius: 13px;
            padding: 12px;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 9px;
            min-width: 0;
        }

        .c2-shop-swatch {
            width: 100%;
            aspect-ratio: 1.7;
            border-radius: 9px;
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            overflow: hidden;
            border: 2px solid #ffffff30;
        }

        .c2-shop-swatch span:nth-child(odd) {
            background: var(--swatch-light);
        }

        .c2-shop-swatch span:nth-child(even) {
            background: var(--swatch-dark);
        }

        .c2-shop-icon {
            font-size: 42px;
            min-height: 52px;
            display: grid;
            place-items: center;
        }

        .c2-shop-item h3 {
            font-size: 16px;
            margin: 0;
        }

        .c2-shop-item p {
            font-size: 12px;
            color: #b9c8d8;
            margin: 0;
        }

        .c2-shop-item button {
            width: 100%;
            font-size: 12px;
        }

        .c2-shop-button.primary {
            background: #e0b85b;
            border-color: #f5d78d;
            color: #20242a;
        }

        .c2-shop-button:disabled {
            opacity: .65;
            cursor: not-allowed;
        }

        .c2-shop-note {
            color: #aebdca;
            text-align: center;
            font-size: 12px;
            line-height: 1.5;
        }

        .c2-shop-status {
            min-height: 20px;
            text-align: center;
            color: #f0d58a;
            font-weight: 700;
        }

        @media (max-width: 430px) {
            #chess2RewardShop {
                padding: 15px 9px 30px;
            }

            .c2-shop-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }

            .c2-shop-item {
                padding: 9px;
            }
        }

        /* Active board theme */
        #board.chess2-themed-board .square.light {
            background: var(--c2-light-square) !important;
        }

        #board.chess2-themed-board .square.dark {
            background: var(--c2-dark-square) !important;
        }

        #board.chess2-themed-board .white-piece .piece {
            color: var(--c2-piece-white) !important;
        }

        #board.chess2-themed-board .black-piece .piece {
            color: var(--c2-piece-black) !important;
        }
    `;

    document.head.appendChild(shopStyle);

    /* -------------------- SHOP SCREEN -------------------- */

    const shopScreen = document.createElement("section");

    shopScreen.id = "chess2RewardShop";
    shopScreen.className = "screen";

    shopScreen.innerHTML = `
        <div class="c2-shop-inner">

            <button class="c2-shop-button c2-shop-back"
                id="c2ShopBack">← Back to Home</button>

            <div class="c2-shop-heading">
                <h1>🛍️ Chess2 Reward Shop</h1>
                <p>Customise your chess experience.</p>
            </div>

            <div class="c2-shop-tabs">
                <button data-category="themes" class="active">🎨 Board Themes</button>
                <button data-category="avatars">👤 Avatars</button>
                <button data-category="badges">🏆 Badges</button>
                <button data-category="frames">🖼️ Frames</button>
                <button data-category="colours">🌈 Username Colours</button>
                <button data-category="titles">⭐ Titles</button>
            </div>

            <div class="c2-shop-preview" id="c2ShopPreview"></div>

            <div class="c2-shop-status" id="c2ShopStatus"></div>

            <div class="c2-shop-grid" id="c2ShopGrid"></div>

            <p class="c2-shop-note">
                Rewarded adverts are not connected yet. Locked rewards
                will show Coming Soon until the advert system is ready.
                Shop selections are currently saved on this device.
            </p>

        </div>
    `;

    document.body.appendChild(shopScreen);

    /* -------------------- HOME BUTTON -------------------- */

    const shopHomeButton = document.createElement("button");

    shopHomeButton.id = "chess2RewardShopButton";
    shopHomeButton.type = "button";
    shopHomeButton.textContent = "🛍️ Reward Shop";

    shopHomeButton.style.cssText = `
        display:block;
        margin:12px auto;
        padding:13px 22px;
        border:1px solid #e8c66e;
        border-radius:10px;
        background:linear-gradient(135deg,#e8c66e,#b8862e);
        color:#1b2028;
        font-weight:800;
        font-size:16px;
        cursor:pointer;
    `;

    if (typeof homeScreen !== "undefined" && homeScreen) {
        homeScreen.appendChild(shopHomeButton);
    } else {
        console.warn("Chess2 home screen was not found.");
    }

    /* -------------------- THEME APPLICATION -------------------- */

    function applyTheme(id) {
        const theme = getTheme(id);
        const board = document.getElementById("board");

        if (!board) return;

        board.classList.add("chess2-themed-board");

        board.style.setProperty("--c2-light-square", theme.light);
        board.style.setProperty("--c2-dark-square", theme.dark);
        board.style.setProperty("--c2-piece-white", theme.piece);
        board.style.setProperty("--c2-piece-black", "#171923");

        shopData.selectedTheme = theme.id;
        saveData();
    }

    function previewBoardHTML(theme) {
        const symbols = [
            "♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜",
            "♟", "♟", "♟", "♟", "♟", "♟", "♟", "♟",
            "", "", "", "", "", "", "", "",
            "", "", "", "", "", "", "", "",
            "", "", "", "", "", "", "", "",
            "", "", "", "", "", "", "", "",
            "♙", "♙", "♙", "♙", "♙", "♙", "♙", "♙",
            "♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖"
        ];

        return `
            <div class="c2-preview-board">
                ${symbols.map((symbol, index) => {
                    const row = Math.floor(index / 8);
                    const col = index % 8;
                    const light = (row + col) % 2 === 0;

                    return `
                        <div class="c2-preview-square"
                            style="
                                background:${light ? theme.light : theme.dark};
                                color:${row < 2 ? "#171923" : theme.piece};
                            ">${symbol}</div>
                    `;
                }).join("")}
            </div>
        `;
    }

    /* -------------------- PREVIEW -------------------- */

    function renderPreview() {
        const container = document.getElementById("c2ShopPreview");
        if (!container) return;

        if (activeCategory === "themes") {
            const theme = getTheme(previewTheme);
            const unlocked = isUnlocked("theme_" + theme.id);
            const selected = shopData.selectedTheme === theme.id;

            container.innerHTML = `
                <h2>${theme.name} Theme</h2>
                ${previewBoardHTML(theme)}
                <p>${unlocked ? "Unlocked" : "Previewing locked theme"}</p>
                <button class="c2-shop-button primary"
                    id="c2ShopUsePreview"
                    ${!unlocked || selected ? "disabled" : ""}>
                    ${selected ? "Currently Selected" : "Use This Theme"}
                </button>
            `;

            const useButton = document.getElementById("c2ShopUsePreview");

            if (useButton) {
                useButton.addEventListener("click", () => {
                    if (!isUnlocked("theme_" + theme.id)) return;

                    applyTheme(theme.id);
                    setStatus(theme.name + " theme selected!");
                    render();
                });
            }

        } else {
            container.innerHTML = `
                <h2>Profile Cosmetics</h2>
                <p>Preview the available cosmetic rewards below.</p>
                <div class="c2-shop-icon">♟️</div>
                <p>Choose a cosmetic to see its details.</p>
            `;
        }
    }

    /* -------------------- STATUS -------------------- */

    function setStatus(message) {
        const status = document.getElementById("c2ShopStatus");
        if (status) status.textContent = message;
    }

    /* -------------------- ITEM CARDS -------------------- */

    function makeThemeCard(theme) {
        const id = "theme_" + theme.id;
        const unlocked = isUnlocked(id);
        const selected = shopData.selectedTheme === theme.id;

        const card = document.createElement("div");
        card.className = "c2-shop-item";

        card.innerHTML = `
            <div class="c2-shop-swatch"
                style="
                    --swatch-light:${theme.light};
                    --swatch-dark:${theme.dark};
                ">
                ${Array.from({ length: 8 }, () => "<span></span>").join("")}
            </div>

            <h3>${theme.name}</h3>

            <p>${selected ? "Currently selected" : unlocked ? "Unlocked" : "Locked reward"}</p>

            <button class="c2-shop-button"
                data-preview="${theme.id}">
                Preview
            </button>

            <button class="c2-shop-button ${unlocked ? "primary" : ""}"
                data-use="${theme.id}"
                ${!unlocked || selected ? "disabled" : ""}>
                ${selected ? "Selected" : unlocked ? "Use Theme" : "Watch Ad to Unlock — Coming Soon"}
            </button>
        `;

        card.querySelector("[data-preview]").addEventListener("click", () => {
            previewTheme = theme.id;
            renderPreview();
            setStatus("Previewing " + theme.name + ".");
        });

        card.querySelector("[data-use]").addEventListener("click", () => {
            if (!isUnlocked(id)) {
                setStatus("Rewarded adverts are coming soon.");
                return;
            }

            applyTheme(theme.id);
            render();
            setStatus(theme.name + " theme selected!");
        });

        return card;
    }

    function makeCosmeticCard(item) {
        const unlocked = isUnlocked(item.id);

        const card = document.createElement("div");
        card.className = "c2-shop-item";

        card.innerHTML = `
            <div class="c2-shop-icon">${item.icon}</div>
            <h3>${item.name}</h3>
            <p>${item.type}</p>
            <button class="c2-shop-button ${unlocked ? "primary" : ""}"
                ${unlocked ? "" : "disabled"}>
                ${unlocked ? "Unlocked" : "Watch Ad to Unlock — Coming Soon"}
            </button>
        `;

        return card;
    }

    /* -------------------- CATEGORY RENDERING -------------------- */

    function render() {
        const grid = document.getElementById("c2ShopGrid");
        if (!grid) return;

        grid.innerHTML = "";

        if (activeCategory === "themes") {
            themes.forEach(theme => {
                grid.appendChild(makeThemeCard(theme));
            });
        } else {
            const categoryMap = {
                avatars: "Avatar",
                badges: "Badge",
                frames: "Frame",
                colours: "Username Colour",
                titles: "Title"
            };

            const wantedType = categoryMap[activeCategory];

            cosmetics
                .filter(item => item.type === wantedType)
                .forEach(item => {
                    grid.appendChild(makeCosmeticCard(item));
                });
        }

        document.querySelectorAll("#chess2RewardShop [data-category]")
            .forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.category === activeCategory
                );
            });

        renderPreview();
    }

    /* -------------------- NAVIGATION -------------------- */

    function openShop() {
        [
            homeScreen,
            difficultyScreen,
            gameScreen,
            rulesScreen,
            document.getElementById("puzzleMenuScreen"),
            document.getElementById("puzzleGameScreen")
        ].forEach(screen => {
            if (!screen) return;

            screen.classList.add("hidden");
            screen.style.display = "none";
        });

        shopScreen.classList.remove("hidden");
        shopScreen.style.display = "flex";

        render();
        setStatus("");
    }

    function closeShop() {
        shopScreen.classList.add("hidden");
        shopScreen.style.display = "none";

        if (typeof showScreen === "function" && homeScreen) {
            showScreen(homeScreen);
        } else if (homeScreen) {
            homeScreen.classList.remove("hidden");
            homeScreen.style.display = "flex";
        }
    }

    shopHomeButton.addEventListener("click", openShop);

    document.getElementById("c2ShopBack")
        .addEventListener("click", closeShop);

    shopScreen.querySelectorAll("[data-category]")
        .forEach(button => {
            button.addEventListener("click", () => {
                activeCategory = button.dataset.category;
                render();
                setStatus("");
            });
        });

    /* -------------------- RESTORE SAVED THEME -------------------- */

    if (isUnlocked("theme_" + shopData.selectedTheme)) {
        applyTheme(shopData.selectedTheme);
    } else {
        shopData.selectedTheme = "modern";
        applyTheme("modern");
    }

    console.log("Chess2 Reward Shop interface loaded.");
})();
