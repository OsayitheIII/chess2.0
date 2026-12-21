"use strict";

/* =========================================================
   SUPABASE CONNECTION
   ========================================================= */

const SUPABASE_URL = "https://ejnpfsgvrymmgpzgjlnu.supabase.co";
const SUPABASE_KEY = "sb_publishable_thjkBTqQbWJg4AkARb7H1g_s_GmwvlL";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* =========================================================
   CHESS2 — COMPLETE INTEGRATED GAME SCRIPT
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

const boardTab = document.getElementById("boardTab");
const historyTab = document.getElementById("historyTab");
const resignTab = document.getElementById("resignTab");
const historyPanel = document.getElementById("historyPanel");

const resignModal = document.getElementById("resignModal");
const cancelResign = document.getElementById("cancelResign");
const confirmResign = document.getElementById("confirmResign");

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

const CHESS2_MATCH_TYPES = {
    Bullet: {
        times: [
            { label: "1 Minute", base: 60, increment: 0 },
            { label: "1 + 2", base: 60, increment: 2 },
            { label: "2 Minutes", base: 120, increment: 0 }
        ],
        ratingKey: "bullet_elo"
    },
    Blitz: {
        times: [
            { label: "3 Minutes", base: 180, increment: 0 },
            { label: "3 + 2", base: 180, increment: 2 },
            { label: "5 Minutes", base: 300, increment: 0 }
        ],
        ratingKey: "blitz_elo"
    },
    Rapid: {
        times: [
            { label: "7 Minutes", base: 420, increment: 0 },
            { label: "7 + 2", base: 420, increment: 2 },
            { label: "10 Minutes", base: 600, increment: 0 }
        ],
        ratingKey: "rapid_elo"
    }
};

/* -------------------- CORE GAME STATE -------------------- */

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

/* -------------------- TIMER STATE -------------------- */

let passPlayTimerChoice = false;
let passPlayTimerEnabled = false;
let clockSeconds = { w: 300, b: 300 };
let clockInterval = null;
let clockLastTick = 0;

/* -------------------- ONLINE & ACCOUNT STATE -------------------- */

let onlineUser = null;
let onlineProfile = null;
let onlineRoom = null;
let onlineColor = null;
let onlinePlayers = { w: "White", b: "Black" };
let onlineChannel = null;
let onlineRoomPollInterval = null;
let onlineBusy = false;
let lastSyncedMoveNumber = 0;

let activeRandomMatch = null;
let matchmakingActive = false;
let matchmakingInterval = null;
let matchmakingStartedAt = 0;
let matchmakingSearching = false;

let onlineClockState = { w: 60, b: 60 };
let onlineClockStartedAt = null;
let onlineClockInterval = null;
let onlineClockBase = 60;
let onlineClockIncrement = 0;

/* -------------------- BASIC HELPERS -------------------- */

function opponent(color) {
    return color === "w" ? "b" : "w";
}

function inside(row, col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function cloneBoard(source) {
    return source.map(piece => (piece ? { ...piece } : null));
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
    return source.filter(piece => piece && piece.color === color).length;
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

/* -------------------- PASS & PLAY TIMER SYSTEM -------------------- */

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
    if (gameMode !== "pass" || !passPlayTimerEnabled || gameOver) {
        clockDisplay.style.display = "none";
        return;
    }

    clockDisplay.style.display = "flex";
    clockLastTick = Date.now();
    updateClockUI();

    clockInterval = setInterval(() => {
        if (gameOver || gameMode !== "pass" || !passPlayTimerEnabled) {
            stopClock();
            return;
        }

        const now = Date.now();
        const elapsed = (now - clockLastTick) / 1000;
        clockLastTick = now;

        clockSeconds[currentTurn] = Math.max(0, clockSeconds[currentTurn] - elapsed);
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

document.getElementById("fiveMinuteChoice").addEventListener("click", () => {
    passPlayTimerChoice = true;
    passPlaySetup.style.display = "none";
    startGame("pass");
});

document.getElementById("noTimerChoice").addEventListener("click", () => {
    passPlayTimerChoice = false;
    passPlaySetup.style.display = "none";
    startGame("pass");
});

document.getElementById("cancelTimerChoice").addEventListener("click", () => {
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

const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT_DIRS = [
    [2, 1], [2, -1], [-2, 1], [-2, -1],
    [1, 2], [1, -2], [-1, 2], [-1, -2]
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
                if (row === startRow && inside(twoRow, col) && !pieceAt(source, twoRow, col)) {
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

        const attacks = generatePseudoMoves(source, i, { attacksOnly: true });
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
            distance: Math.abs(row - originalKingRow) + Math.abs(col - originalKingCol)
        };
    });

    const nearestDistance = Math.min(...ranked.map(candidate => candidate.distance));
    const nearest = ranked.filter(candidate => candidate.distance === nearestDistance);
    const chosen = nearest[Math.floor(Math.random() * nearest.length)];

    source[chosen.index].type = "KING";
    source[chosen.index].cooldown = 0;

    return true;
}

/* -------------------- APPLYING MOVES -------------------- */

function decrementCooldowns(source, color) {
    for (const piece of source) {
        if (piece && piece.color === color && piece.cooldown > 0) {
            piece.cooldown--;
        }
    }
}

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

    if (allowSuccession && captured && captured.type === "KING") {
        performSuccession(result, captured.color);
    }

    return result;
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
        if (!piece || piece.color !== color || piece.type !== "TANK" || piece.cooldown > 0) {
            continue;
        }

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

function hasAnyAvailableAction(source, color) {
    return (
        getLegalMoves(source, color).length > 0 ||
        getLegalSmashes(source, color).length > 0
    );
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

    addHistory(`${color === "w" ? "White" : "Black"} promoted to ${PIECE_NAMES[type]}.`);
    finishTurn();
}

/* -------------------- ROYAL SUCCESSION NO-MOVE RULE -------------------- */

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

    addHistory(`${color === "w" ? "White" : "Black"} had no available moves. Royal Succession took place.`);
    renderBoard();
    updateUI();

    if (!hasAnyAvailableAction(board, color)) {
        endGame(
            opponent(color),
            `${color === "w" ? "White" : "Black"} could not continue after Royal Succession.`
        );
        return "game-over";
    }

    if (statusText) {
        statusText.textContent = `${color === "w" ? "White" : "Black"} has a new King!`;
    }

    return "succeeded";
}

/* -------------------- TURN CONTROL (UNIFIED LOCAL + ONLINE) -------------------- */

function finishTurn() {
    const previousTurn = currentTurn;
    const now = Date.now();

    const elapsed = onlineClockStartedAt
        ? Math.max(0, (now - Date.parse(onlineClockStartedAt)) / 1000)
        : 0;

    decrementCooldowns(board, previousTurn);
    currentTurn = opponent(currentTurn);

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    if (countPieces(board, currentTurn) === 0) {
        renderBoard();
        updateUI();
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

    if (gameMode === "online" && !gameOver) {
        if (activeRandomMatch) {
            onlineClockState[previousTurn] =
                Math.max(0, onlineClockState[previousTurn] - elapsed) + onlineClockIncrement;
            onlineClockStartedAt = new Date(now).toISOString();
            updateMatchClockUI();
        }
        syncOnlineRoom();
        return;
    }

    if (gameMode === "ai" && currentTurn === "b" && !gameOver) {
        setTimeout(makeAIMove, 450);
    }
}

/* -------------------- HISTORY -------------------- */

function renderHistoryList() {
    if (!moveHistory) return;
    moveHistory.innerHTML = history
        .map(item => `<div class="history-item">${escapeHTML(item)}</div>`)
        .join("");
    moveHistory.scrollTop = moveHistory.scrollHeight;
}

function addHistory(message) {
    history.push(message);
    renderHistoryList();
}

/* -------------------- GAME END & AUTHORITATIVE RESULTS -------------------- */

function endGame(winner, reason) {
    if (gameOver) return;

    const wasOnline = gameMode === "online" && onlineRoom;
    const roomSnapshot = onlineRoom ? { ...onlineRoom } : null;
    const randomSnapshot = activeRandomMatch ? { ...activeRandomMatch } : null;

    gameOver = true;
    aiThinking = false;
    stopClock();
    stopMatchClock();

    const winnerName =
        winner === "draw"
            ? "Draw"
            : winner === "w"
                ? `White (${onlinePlayers.w})`
                : `Black (${onlinePlayers.b})`;

    if (statusText) {
        statusText.textContent = winner === "draw" ? "Match drawn!" : `${winnerName} wins!`;
    }

    showMessage(winner === "draw" ? "Match Drawn!" : `${winnerName} wins!`, reason);

    if (gameMode === "ai" && winner !== "draw") {
        updatePlayerRating(winner === "w");
    }

    if (wasOnline && roomSnapshot) {
        syncOnlineRoom(winner, reason);
        submitAuthoritativeOnlineResult(roomSnapshot, randomSnapshot, winner, reason);
    }
}

function updatePlayerRating(playerWon) {
    const expected = 1 / (1 + Math.pow(10, (aiDifficulty.rating - playerRating) / 400));
    const actual = playerWon ? 1 : 0;
    playerRating = Math.round(playerRating + 32 * (actual - expected));
    addHistory(`Your AI practice rating is now ${playerRating}.`);
}

/* -------------------- PLAYER INPUT -------------------- */

function selectSquare(index) {
    if (gameOver || aiThinking || pendingPromotion) return;

    if (gameMode === "ai" && currentTurn === "b") return;

    if (gameMode === "online") {
        if (!onlineColor || currentTurn !== onlineColor) {
            onlineMessage("Wait for your opponent's move.");
            return;
        }
    }

    const piece = board[index];

    if (chainContinuation !== null) {
        if (piece && piece.color === currentTurn) {
            selectedSquare = index;
            legalMoves = getLegalMoves(board, currentTurn, index).filter(move => board[move.to]);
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

    if (gameMode === "online" && movingPiece.color !== onlineColor) {
        return;
    }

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
    const followUps = getLegalMoves(board, currentTurn, index).filter(move => board[move.to]);

    if (followUps.length > 0) {
        chainContinuation = index;
        selectedSquare = index;
        legalMoves = followUps;
        if (statusText) {
            statusText.textContent = "Chain Knight: choose another capture!";
        }
        renderBoard();
        return;
    }

    finishTurn();
}

/* -------------------- ABILITIES -------------------- */

function useTankSmash(index) {
    if (gameOver || aiThinking) return;
    if (gameMode === "online" && currentTurn !== onlineColor) return;

    const tank = board[index];
    if (!tank || tank.type !== "TANK" || tank.color !== currentTurn) return;

    const action = getLegalSmashes(board, currentTurn).find(item => item.index === index);
    if (!action) {
        if (statusText) {
            statusText.textContent = "That Tank cannot use Smash right now.";
        }
        return;
    }

    board = applySmash(board, index, true);
    addHistory(`${currentTurn === "w" ? "White" : "Black"} Tank used SMASH.`);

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
            !getLegalSmashes(board, currentTurn).some(action => action.index === selectedSquare);

        button.addEventListener("click", () => useTankSmash(selectedSquare));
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
            square.className = "square " + ((row + col) % 2 === 0 ? "light" : "dark");

            if (selectedSquare === index) {
                square.classList.add("selected");
            }

            const move = legalMoves.find(item => item.to === index);
            if (move) {
                square.classList.add(board[index] ? "capture-move" : "legal-move");
            }

            if (lastMove && (lastMove.from === index || lastMove.to === index)) {
                square.classList.add("last-move");
            }

            const piece = board[index];
            if (piece) {
                const wrapper = document.createElement("span");
                wrapper.className = `piece-wrapper ${piece.color === "w" ? "white-piece" : "black-piece"}`;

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
                    accessory.className = `piece-accessory accessory-${piece.type.toLowerCase()}`;
                    accessory.textContent = accessories[piece.type] === "rifle" ? "" : accessories[piece.type];
                    wrapper.appendChild(accessory);
                }

                wrapper.title = `${piece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[piece.type]}`;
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

/* -------------------- UI WITH PLAYER USERNAMES -------------------- */

function updateUI() {
    if (turnLabel) {
        if (gameMode === "online") {
            const activeName = currentTurn === "w" ? onlinePlayers.w : onlinePlayers.b;
            const yourTag = currentTurn === onlineColor ? " — YOUR TURN" : " — Opponent's turn";
            turnLabel.textContent = `${currentTurn === "w" ? "White" : "Black"} (${activeName})${yourTag}`;
        } else {
            turnLabel.textContent = currentTurn === "w" ? "White to move" : "Black to move";
        }
    }

    if (whiteLabel) {
        if (gameMode === "online") {
            const youBadge = onlineColor === "w" ? " [YOU]" : "";
            whiteLabel.textContent = `⬜ White (${onlinePlayers.w}${youBadge}) • Pieces: ${countPieces(board, "w")}`;
        } else {
            whiteLabel.textContent = `White pieces: ${countPieces(board, "w")}`;
        }
    }

    if (blackLabel) {
        if (gameMode === "online") {
            const youBadge = onlineColor === "b" ? " [YOU]" : "";
            blackLabel.textContent = `⬛ Black (${onlinePlayers.b}${youBadge}) • Pieces: ${countPieces(board, "b")}`;
        } else {
            blackLabel.textContent = `Black pieces: ${countPieces(board, "b")}`;
        }
    }

    if (selectedText) {
        selectedText.textContent = selectedSquare === null
            ? "Select a piece"
            : `Selected: ${PIECE_NAMES[board[selectedSquare]?.type] || "Piece"}`;
    }

    if (!gameOver && statusText) {
        if (gameMode === "online") {
            const roleText = `You are ${onlineColor === "w" ? "White" : "Black"} (${onlinePlayers[onlineColor]}).`;
            statusText.textContent = isInCheck(board, currentTurn)
                ? `King under attack! ${roleText}`
                : `${currentTurn === onlineColor ? "Your turn!" : "Waiting for opponent..."} ${roleText}`;
        } else {
            statusText.textContent = isInCheck(board, currentTurn)
                ? "King under attack! Protect your King."
                : "Capture every enemy piece to win.";
        }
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
        const choice = evaluatePromotionChoice(result, action.move.to, piece.color);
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
            const score = minimax(next, depth - 1, false, alpha, beta);
            best = Math.max(best, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) break;
        }
        return best;
    }

    let best = Infinity;
    for (const action of actions) {
        const next = applyAIAction(source, action);
        const score = minimax(next, depth - 1, true, alpha, beta);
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
        let score = minimax(next, aiDifficulty.depth - 1, false, -Infinity, Infinity);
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
        const followUps = getLegalMoves(board, "b", currentIndex).filter(move => board[move.to]);
        if (!followUps.length) break;

        followUps.sort((a, b) => {
            const valueA = VALUES[board[a.to]?.type] || 0;
            const valueB = VALUES[board[b.to]?.type] || 0;
            return valueB - valueA;
        });

        const move = followUps[0];
        const chainPiece = board[move.from];
        const captured = board[move.to];

        if (!chainPiece || chainPiece.type !== "CHAIN" || !captured) break;

        board = applyMove(board, move, false, true);
        lastMove = move;
        captureCount++;

        addHistory(
            `Black Chain Knight continued its capture to ${squareName(Math.floor(move.to / 8), move.to % 8)}.`
        );

        renderBoard();
        currentIndex = move.to;

        if (captureCount >= 64) break;
    }
}

/* -------------------- AI TURN -------------------- */

function makeAIMove() {
    if (gameOver || currentTurn !== "b" || aiThinking) return;

    if (!hasAnyAvailableAction(board, "b")) {
        const result = resolveNoMoveSuccession("b");
        if (result === "succeeded") {
            setTimeout(makeAIMove, 450);
        }
        return;
    }

    aiThinking = true;
    if (statusText) {
        statusText.textContent = `${aiDifficulty.name} AI is thinking...`;
    }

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
        if (movedPiece && movedPiece.type === "PAWN" && Math.floor(move.to / 8) === 7) {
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
    if (typeof puzzleMenuScreen !== "undefined" && puzzleMenuScreen) {
        puzzleMenuScreen.style.display = "none";
    }
    if (typeof puzzleGameScreen !== "undefined" && puzzleGameScreen) {
        puzzleGameScreen.style.display = "none";
    }

    for (const element of [homeScreen, difficultyScreen, gameScreen, rulesScreen]) {
        if (!element) continue;
        element.classList.add("hidden");
        element.style.display = "none";
    }

    if (!screen) return;

    screen.classList.remove("hidden");
    screen.style.display = "flex";
}

function setGameTab(tab) {
    if (!boardTab || !historyTab || !resignTab) return;

    boardTab.classList.toggle("active", tab === "board");
    historyTab.classList.toggle("active", tab === "history");

    if (historyPanel) {
        historyPanel.classList.toggle("hidden", tab !== "history");
    }
}

function startGame(mode, difficulty = null) {
    stopClock();
    stopMatchClock();

    gameMode = mode;
    aiDifficulty = difficulty || DIFFICULTIES[0];
    onlinePlayers = { w: "White", b: "Black" };

    passPlayTimerEnabled = mode === "pass" && passPlayTimerChoice;
    clockSeconds = { w: 300, b: 300 };
    clockDisplay.style.display = "none";
    if (onlineClockDisplay) {
        onlineClockDisplay.style.display = "none";
    }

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

    addHistory("New game started.");

    if (gameMode === "ai") {
        addHistory(`Playing against ${aiDifficulty.name} AI (${aiDifficulty.rating} target rating).`);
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
    aiButton.addEventListener("click", () => showScreen(difficultyScreen));
}

if (backButton) {
    backButton.addEventListener("click", () => showScreen(homeScreen));
}

if (leaveGameButton) {
    leaveGameButton.addEventListener("click", () => {
        stopClock();
        stopMatchClock();
        if (gameMode === "online") {
            leaveOnlineRoom(true);
        }
        gameOver = true;
        aiThinking = false;
        setGameTab("board");
        showScreen(homeScreen);
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
        stopClock();
        stopMatchClock();
        if (gameMode === "online") {
            leaveOnlineRoom(true);
        }
        gameOver = true;
        aiThinking = false;
        setGameTab("board");
        showScreen(homeScreen);
    });
}

if (rulesButton) {
    rulesButton.addEventListener("click", () => showScreen(rulesScreen));
}

if (rulesBackButton) {
    rulesBackButton.addEventListener("click", () => showScreen(homeScreen));
}

if (newGameButton) {
    newGameButton.addEventListener("click", () => {
        if (gameMode === "online") {
            onlineMessage("Leave the online room first to start a new game.");
            return;
        }
        startGame(gameMode, aiDifficulty);
    });
}

if (messageClose) {
    messageClose.addEventListener("click", hideMessage);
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

        if (gameMode === "online" && onlineColor) {
            const resigningName = onlinePlayers[onlineColor];
            endGame(
                opponent(onlineColor),
                `${onlineColor === "w" ? "White" : "Black"} (${resigningName}) resigned.`
            );
            return;
        }

        endGame(
            opponent(currentTurn),
            `${currentTurn === "w" ? "White" : "Black"} resigned.`
        );
    });
}

function setupDifficultyButtons() {
    if (!difficultyScreen) return;

    const existing = difficultyScreen.querySelectorAll("[data-difficulty]");
    existing.forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.difficulty);
            const difficulty = DIFFICULTIES[index];
            if (difficulty) startGame("ai", difficulty);
        });
    });

    if (existing.length === 0) {
        const container = document.createElement("div");
        container.className = "difficulty-options";

        DIFFICULTIES.forEach((difficulty, index) => {
            const button = document.createElement("button");
            button.textContent = `${difficulty.name} — ${difficulty.rating}`;
            button.dataset.difficulty = index;
            button.addEventListener("click", () => startGame("ai", difficulty));
            container.appendChild(button);
        });

        difficultyScreen.appendChild(container);
    }
}

setupDifficultyButtons();
setGameTab("board");
showScreen(homeScreen);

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
    <div id="puzzleControls" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;"></div>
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

function showPuzzleScreen(screen) {
    showScreen(screen);
}

function puzzleSeedFromDate() {
    const date = new Date();
    const text = date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate();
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

function generateProceduralMidgame(random) {
    const position = Array(64).fill(null);
    const occupied = new Set();

    const queenSquare = puzzleRandomSquare(random, occupied);
    const whiteKingSquare = puzzleRandomSquare(random, occupied);
    const blackKingSquare = puzzleRandomSquare(random, occupied);

    if (queenSquare < 0 || whiteKingSquare < 0 || blackKingSquare < 0) return null;

    position[queenSquare] = makePiece("QUEEN", "w");
    position[whiteKingSquare] = makePiece("KING", "w");
    position[blackKingSquare] = makePiece("KING", "b");

    const possibleTargets = generatePseudoMoves(position, queenSquare).filter(move => !position[move.to]);
    if (!possibleTargets.length) return null;

    const chosen = possibleTargets[puzzleRandomInt(0, possibleTargets.length - 1, random)];
    const enemyTypes = ["ROOK", "BISHOP", "KNIGHT", "DRAGON", "SNIPER", "TANK", "QUEEN"];
    const targetType = enemyTypes[puzzleRandomInt(0, enemyTypes.length - 1, random)];
    position[chosen.to] = makePiece(targetType, "b");

    const extraTypes = ["PAWN", "PAWN", "KNIGHT", "BISHOP", "ROOK"];
    for (let i = 0; i < puzzleRandomInt(1, 4, random); i++) {
        const square = puzzleRandomSquare(random, occupied);
        if (square < 0 || position[square]) continue;
        const type = extraTypes[puzzleRandomInt(0, extraTypes.length - 1, random)];
        position[square] = makePiece(type, random() < 0.5 ? "w" : "b");
    }

    const stillReachable = generatePseudoMoves(position, queenSquare).some(move => move.to === chosen.to);
    if (!stillReachable) return null;

    return {
        board: position,
        kind: "midgame",
        solution: { from: queenSquare, to: chosen.to },
        targetName: PIECE_NAMES[targetType]
    };
}

function generateProceduralEndgame(random) {
    const position = Array(64).fill(null);
    const occupied = new Set();

    const queenSquare = puzzleRandomSquare(random, occupied);
    const whiteKingSquare = puzzleRandomSquare(random, occupied);
    const blackKingSquare = puzzleRandomSquare(random, occupied);

    if (queenSquare < 0 || whiteKingSquare < 0 || blackKingSquare < 0) return null;

    position[queenSquare] = makePiece("QUEEN", "w");
    position[whiteKingSquare] = makePiece("KING", "w");
    position[blackKingSquare] = makePiece("KING", "b");

    const sequence = [];
    let currentQueenSquare = queenSquare;
    const enemyTypes = ["BISHOP", "ROOK", "KNIGHT", "TANK", "SNIPER"];

    for (let step = 0; step < 2; step++) {
        const possible = generatePseudoMoves(position, currentQueenSquare).filter(move => !position[move.to]);
        if (!possible.length) return null;

        const chosen = possible[puzzleRandomInt(0, possible.length - 1, random)];
        const type = enemyTypes[puzzleRandomInt(0, enemyTypes.length - 1, random)];

        position[chosen.to] = makePiece(type, "b");
        sequence.push({ from: currentQueenSquare, to: chosen.to });

        position[chosen.to] = position[currentQueenSquare];
        position[currentQueenSquare] = null;
        currentQueenSquare = chosen.to;
    }

    const finalMoves = generatePseudoMoves(position, currentQueenSquare).filter(move => move.to === blackKingSquare);
    if (!finalMoves.length) return null;

    sequence.push({ from: currentQueenSquare, to: blackKingSquare });

    return {
        board: position,
        kind: "endgame",
        sequence
    };
}

function generatePuzzle(seed) {
    const random = makePuzzleRandom(seed);

    for (let attempt = 0; attempt < 80; attempt++) {
        const generated = random() < 0.5
            ? generateProceduralMidgame(random)
            : generateProceduralEndgame(random);

        if (!generated) continue;

        if (generated.kind === "midgame") {
            const moves = generatePseudoMoves(generated.board, generated.solution.from);
            if (!moves.some(move => move.to === generated.solution.to)) continue;
        } else {
            let valid = true;
            let testBoard = cloneBoard(generated.board);

            for (const move of generated.sequence) {
                if (
                    !testBoard[move.from] ||
                    !testBoard[move.to] ||
                    testBoard[move.to].color !== "b" ||
                    !generatePseudoMoves(testBoard, move.from).some(item => item.to === move.to)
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

    const fallback = Array(64).fill(null);
    fallback[60] = makePiece("KING", "w");
    fallback[4] = makePiece("KING", "b");
    fallback[35] = makePiece("QUEEN", "w");
    fallback[51] = makePiece("ROOK", "b");
    fallback[21] = makePiece("BISHOP", "b");
    fallback[42] = makePiece("KNIGHT", "w");
    fallback[13] = makePiece("PAWN", "b");
    fallback[48] = makePiece("PAWN", "w");

    return {
        board: fallback,
        kind: "midgame",
        solution: { from: 35, to: 51 },
        targetName: "Rook"
    };
}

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

    const status = document.getElementById("puzzleStatus");
    if (status) {
        status.textContent = puzzleState.kind === "midgame"
            ? "Find the best move. Look carefully at the position."
            : "Find a way to win. Think about the order of your captures.";
    }

    showPuzzleScreen(puzzleGameScreen);
    renderPuzzleBoard();
}

function getPuzzleSmashes(source) {
    const actions = [];
    for (let i = 0; i < 64; i++) {
        const piece = source[i];
        if (piece && piece.color === "w" && piece.type === "TANK" && piece.cooldown <= 0) {
            const targets = tankSmashTargets(source, i);
            if (targets.length) {
                actions.push({ index: i, targets });
            }
        }
    }
    return actions;
}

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
        square.className = "square " + ((row + col) % 2 === 0 ? "light" : "dark");

        const piece = p.board[i];
        if (p.selected === i) square.classList.add("selected");
        if (p.moves.some(move => move.to === i)) {
            square.classList.add(piece ? "capture-move" : "legal-move");
        }

        if (piece) {
            const symbol = document.createElement("span");
            symbol.textContent = piece.type === "DRAGON" ? "🐉" : SYMBOLS[piece.color][piece.type];
            symbol.style.fontSize = "clamp(23px, 8vw, 48px)";
            symbol.style.lineHeight = "1";
            symbol.style.color = piece.color === "w" ? "#ffffff" : "#202020";
            symbol.style.textShadow = piece.color === "w" ? "1px 2px 3px #222" : "1px 1px 2px #fff";
            square.appendChild(symbol);
            square.title = `${piece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[piece.type]}`;
        }

        square.addEventListener("click", () => handlePuzzleSquare(i));
        element.appendChild(square);
    }

    if (p.selected !== null && p.board[p.selected]?.type === "TANK") {
        const smash = getPuzzleSmashes(p.board).find(action => action.index === p.selected);
        const button = document.createElement("button");
        button.textContent = "SMASH";
        button.disabled = !smash || p.solved;

        button.addEventListener("click", () => {
            if (!smash || p.solved) return;
            const selected = p.selected;
            const targets = smash.targets.slice();
            const expected = p.kind === "midgame" ? p.solution : p.sequence[p.sequenceIndex];
            const matches = expected && expected.from === selected && targets.includes(expected.to);

            p.board = applySmash(p.board, selected, false);
            if (matches && p.kind === "midgame") {
                solvePuzzle("You found the winning Smash!");
                return;
            }
            resetPuzzle("That wasn't the intended tactic. Try again.");
        });

        controls.appendChild(button);
    }

    if (p.chainAt !== null) {
        const message = document.createElement("p");
        message.textContent = "Chain Knight: continue capturing!";
        controls.appendChild(message);
    }
}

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
    if (move) playPuzzleMove(move);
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
        const followUps = generatePseudoMoves(p.board, move.to).filter(item => p.board[item.to]);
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

function finishPuzzleMove(move = null) {
    const p = puzzleState;
    if (!p || p.solved) return;

    decrementCooldowns(p.board, "w");
    p.chainAt = null;
    p.selected = null;
    p.moves = [];

    if (p.kind === "midgame") {
        const solution = p.solution;
        if (move && move.from === solution.from && move.to === solution.to) {
            solvePuzzle("You found the winning move!");
            return;
        }
        resetPuzzle("Not quite. Look for the strongest capture.");
        return;
    }

    const expected = p.sequence[p.sequenceIndex];
    if (expected && move && move.from === expected.from && move.to === expected.to) {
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
    document.getElementById("puzzleStatus").textContent = `PUZZLE SOLVED! ${message}`;
    renderPuzzleBoard();

    const controls = document.getElementById("puzzleControls");
    controls.innerHTML = "";

    const next = document.createElement("button");
    next.textContent = puzzleMode === "daily" ? "Replay Puzzle" : "Generate Next Puzzle ∞";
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

if (puzzlesHomeButton) {
    puzzlesHomeButton.addEventListener("click", () => showPuzzleScreen(puzzleMenuScreen));
}
document.getElementById("dailyPuzzleButton").addEventListener("click", () => startPuzzle("daily"));
document.getElementById("infinitePuzzleButton").addEventListener("click", () => startPuzzle("infinite"));
document.getElementById("puzzleMenuBack").addEventListener("click", () => showScreen(homeScreen));
document.getElementById("puzzleBackButton").addEventListener("click", () => showPuzzleScreen(puzzleMenuScreen));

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
    #puzzleMenuScreen h1 { color: #f0d58a; font-size: clamp(30px, 7vw, 44px); text-shadow: 0 3px 12px rgba(0,0,0,.6); margin-bottom: 0; }
    #puzzleMenuScreen p { color: #c8c9bd; text-align: center; max-width: 330px; line-height: 1.5; }
    #puzzleMenuScreen button {
        width: min(100%, 330px); min-height: 64px; padding: 14px 20px; border-radius: 15px;
        border: 1px solid rgba(255,255,255,.13); color: #fff; font-size: 17px; font-weight: 800;
        letter-spacing: .3px; cursor: pointer; background: linear-gradient(135deg, #527b38, #304d2c);
        box-shadow: 0 5px 0 #20351e, 0 9px 18px rgba(0,0,0,.28); transition: transform .15s, filter .15s, box-shadow .15s;
    }
    #puzzleMenuScreen button:hover { filter: brightness(1.18); transform: translateY(-2px); }
    #puzzleMenuScreen button:active { transform: translateY(3px); box-shadow: 0 2px 0 #20351e; }
    #dailyPuzzleButton { background: linear-gradient(135deg, #b18b3e, #806027) !important; box-shadow: 0 5px 0 #533d1b, 0 9px 18px rgba(0,0,0,.28) !important; }
    #infinitePuzzleButton { background: linear-gradient(135deg, #527fba, #304e7c) !important; box-shadow: 0 5px 0 #203653, 0 9px 18px rgba(0,0,0,.28) !important; }
    #puzzleMenuBack { background: linear-gradient(135deg, #494b49, #303230) !important; box-shadow: 0 5px 0 #202120, 0 9px 18px rgba(0,0,0,.28) !important; }
    #puzzleGameScreen { background: linear-gradient(145deg, #252923, #191c19); border: 1px solid rgba(190,164,93,.25); border-radius: 18px; box-shadow: 0 12px 35px rgba(0,0,0,.3); }
    #puzzleGameScreen h2 { color: #f0d58a; margin-bottom: 2px; }
    #puzzleStatus { color: #e1e4d9; text-align: center; max-width: 440px; line-height: 1.5; }
    #puzzleGameScreen #puzzleControls button, #puzzleBackButton {
        border: 1px solid rgba(255,255,255,.15); border-radius: 11px; padding: 12px 20px;
        color: white; font-weight: bold; background: linear-gradient(135deg, #527b38, #304d2c); box-shadow: 0 4px 0 #20351e;
    }
    #puzzleGameScreen #puzzleBoard { border: 5px solid #343a30; border-radius: 7px; overflow: hidden; box-shadow: 0 12px 30px rgba(0,0,0,.4); }
`;
document.head.appendChild(puzzleUpgradeStyle);
/* =========================================================
   CHESS2 — SUPABASE ACCOUNTS, PROFILES & ONLINE MULTIPLAYER
   ========================================================= */

const onlineStyle = document.createElement("style");
onlineStyle.textContent = `
#onlineMenu, #chess2Matchmaking {
    display:flex;
    flex-direction:column;
    gap:12px;
    width:min(100%,440px);
    margin:14px auto;
    padding:18px;
    box-sizing:border-box;
    background:#262421;
    color:white;
    border:1px solid #81b64c;
    border-radius:16px;
}
#onlineMenu h2, #chess2Matchmaking h2 { color:#f0d58a; text-align:center; margin:0; }
#chess2Matchmaking h3 { margin:5px 0; color:#d9d9d9; }
#onlineMenu input, #chess2Matchmaking select {
    width:100%;
    box-sizing:border-box;
    padding:13px;
    border-radius:8px;
    border:1px solid #777;
    background:#383630;
    color:white;
    font-size:16px;
}
#onlineMenu button, #chess2Matchmaking button {
    padding:13px;
    border:0;
    border-radius:9px;
    background:#81b64c;
    color:#17200f;
    font-weight:bold;
    font-size:15px;
    cursor:pointer;
}
#onlineMenu button.secondary, #chess2Matchmaking button.secondary {
    background:#454640;
    color:white;
}
#chess2Matchmaking button:disabled { opacity:.45; cursor:not-allowed; }
#onlineStatus, #chess2MatchStatus {
    min-height:24px;
    color:#d9d9d9;
    text-align:center;
    line-height:1.5;
}
#onlineRoomCode {
    font-size:25px;
    letter-spacing:4px;
    text-align:center;
    color:#f0d58a;
    font-weight:bold;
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
    font-size:17px;
    font-weight:bold;
    width:min(100%,460px);
    box-sizing:border-box;
}
.chess2-clock-active { color:#9bc66a; }
`;
document.head.appendChild(onlineStyle);

/* -------------------- ONLINE MENU UI -------------------- */

const onlineMenu = document.createElement("section");
onlineMenu.id = "onlineMenu";
onlineMenu.innerHTML = `
    <h2>🌐 Chess2 Online</h2>

    <div id="onlineAccountArea">
        <input id="onlineEmail" type="email" placeholder="Email address" autocomplete="email">
        <input id="onlinePassword" type="password" placeholder="Password" autocomplete="current-password">
        <input id="onlineUsername" type="text" placeholder="Username (for new accounts)" maxlength="24">
        <button id="onlineRegister">Create Account</button>
        <button id="onlineLogin" class="secondary">Log In</button>
    </div>

    <div id="onlineLoggedIn" style="display:none">
        <p id="onlineWelcome" style="margin:0;text-align:center;font-weight:bold;"></p>

        <div id="chess2ProfileDisplay" style="
            padding:14px;
            background:#302e2b;
            border:1px solid #81b64c;
            border-radius:12px;
            color:white;
            text-align:center;
            line-height:1.7;
        ">
            <h3 style="color:#f0d58a;margin:0 0 6px">♛ Your Chess2 Profile</h3>
            <div id="chess2ProfileElo">Overall ELO: 1000</div>
            <div id="chess2ProfileRecord">W: 0 • L: 0 • D: 0 (0 games)</div>
            <small style="color:#9bc66a">Automatically synced to your account</small>
        </div>

        <button id="createOnlineRoom">Create Private Room</button>
        <input id="joinRoomCode" placeholder="Enter room code" maxlength="8">
        <button id="joinOnlineRoom">Join Private Room</button>
        <div id="onlineRoomCode"></div>

        <button id="onlineSaveButton" class="secondary">Save Local Board to Cloud</button>
        <button id="onlineLoadButton" class="secondary">Load Cloud Board</button>
        <button id="onlineLogout" class="secondary">Log Out</button>
    </div>

    <p id="onlineStatus">Log in to play online.</p>
`;

if (homeScreen) {
    homeScreen.appendChild(onlineMenu);
}

/* -------------------- MATCHMAKING UI -------------------- */

const matchmakingMenu = document.createElement("section");
matchmakingMenu.id = "chess2Matchmaking";
matchmakingMenu.innerHTML = `
    <h2>♛ Random Matchmaking</h2>

    <div id="chess2RatingCards">
        <div class="chess2-rating-card">Bullet<strong id="bulletRating">300</strong></div>
        <div class="chess2-rating-card">Blitz<strong id="blitzRating">300</strong></div>
        <div class="chess2-rating-card">Rapid<strong id="rapidRating">300</strong></div>
    </div>

    <h3>Choose category</h3>
    <select id="matchCategory">
        <option value="Bullet">Bullet</option>
        <option value="Blitz">Blitz</option>
        <option value="Rapid">Rapid</option>
    </select>

    <h3>Choose time control</h3>
    <select id="matchTimeControl"></select>

    <button id="findRandomMatch">FIND RANDOM OPPONENT</button>
    <button id="cancelRandomMatch" class="secondary" style="display:none">CANCEL MATCHMAKING</button>

    <div id="chess2MatchStatus">Choose your category and time control.</div>
`;

if (homeScreen) {
    homeScreen.appendChild(matchmakingMenu);
}

/* -------------------- ONLINE CLOCK DISPLAY -------------------- */

const onlineClockDisplay = document.createElement("div");
onlineClockDisplay.id = "chess2OnlineClock";
onlineClockDisplay.innerHTML = `
    <span id="onlineWhiteClock">White: 1:00</span>
    <span id="onlineBlackClock">Black: 1:00</span>
`;
if (gameScreen) {
    gameScreen.appendChild(onlineClockDisplay);
}

function onlineMessage(message) {
    const el = document.getElementById("onlineStatus");
    if (el) el.textContent = message;
}

function matchmakingMessage(message) {
    const el = document.getElementById("chess2MatchStatus");
    if (el) el.textContent = message;
}

/* -------------------- PROFILES & DATABASE SYNC -------------------- */

async function fetchOrCreateProfile(user) {
    if (!user) {
        onlineProfile = null;
        return null;
    }

    const fallbackName =
        (user.user_metadata?.username || "").trim() ||
        (user.email ? user.email.split("@")[0] : "Player");

    let { data, error } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Profile fetch error:", error);
        return null;
    }

    if (!data) {
        const { data: inserted, error: insertError } = await supabaseClient
            .from("profiles")
            .insert({
                id: user.id,
                username: fallbackName
            })
            .select()
            .single();

        if (insertError) {
            console.error("Profile creation error:", insertError);
            return null;
        }
        data = inserted;
    }

    onlineProfile = data;
    playerRating = data.elo || 1000;
    updateProfileDisplays();
    return data;
}

function getCategoryRating(category) {
    if (!onlineProfile) return 300;
    const key = CHESS2_MATCH_TYPES[category]?.ratingKey;
    return key && Number.isFinite(Number(onlineProfile[key]))
        ? Number(onlineProfile[key])
        : 300;
}

function updateProfileDisplays() {
    const bulletEl = document.getElementById("bulletRating");
    const blitzEl = document.getElementById("blitzRating");
    const rapidEl = document.getElementById("rapidRating");
    const eloEl = document.getElementById("chess2ProfileElo");
    const recordEl = document.getElementById("chess2ProfileRecord");
    const welcomeEl = document.getElementById("onlineWelcome");

    if (!onlineProfile) {
        if (bulletEl) bulletEl.textContent = "300";
        if (blitzEl) blitzEl.textContent = "300";
        if (rapidEl) rapidEl.textContent = "300";
        return;
    }

    if (welcomeEl) {
        welcomeEl.textContent = `Logged in as ${onlineProfile.username}`;
    }
    if (eloEl) {
        eloEl.textContent = `Overall ELO: ${onlineProfile.elo}`;
    }
    if (recordEl) {
        recordEl.textContent =
            `W: ${onlineProfile.wins} • L: ${onlineProfile.losses} • D: ${onlineProfile.draws} (${onlineProfile.games_played} games)`;
    }
    if (bulletEl) bulletEl.textContent = onlineProfile.bullet_elo;
    if (blitzEl) blitzEl.textContent = onlineProfile.blitz_elo;
    if (rapidEl) rapidEl.textContent = onlineProfile.rapid_elo;
}

async function resolveRoomPlayerNames(room) {
    const names = { w: "White", b: "Black" };
    if (!room) return names;

    if (room.white_username) names.w = room.white_username;
    if (room.black_username) names.b = room.black_username;

    const ids = [room.host_id, room.guest_id].filter(Boolean);
    if (ids.length > 0 && (!room.white_username || !room.black_username)) {
        const { data } = await supabaseClient
            .from("profiles")
            .select("id, username")
            .in("id", ids);

        if (Array.isArray(data)) {
            for (const row of data) {
                if (row.id === room.host_id) names.w = row.username;
                if (row.id === room.guest_id) names.b = row.username;
            }
        }
    }

    if (onlineUser && onlineProfile) {
        if (room.host_id === onlineUser.id) names.w = onlineProfile.username;
        if (room.guest_id === onlineUser.id) names.b = onlineProfile.username;
    }

    return names;
}

/* -------------------- AUTHENTICATION -------------------- */

function updateOnlineAccountUI() {
    const account = document.getElementById("onlineAccountArea");
    const loggedIn = document.getElementById("onlineLoggedIn");
    const welcome = document.getElementById("onlineWelcome");

    if (!onlineUser) {
        account.style.display = "flex";
        account.style.flexDirection = "column";
        account.style.gap = "12px";
        loggedIn.style.display = "none";
        onlineProfile = null;
        updateProfileDisplays();
        return;
    }

    account.style.display = "none";
    loggedIn.style.display = "flex";
    loggedIn.style.flexDirection = "column";
    loggedIn.style.gap = "12px";

    const name = onlineProfile?.username || onlineUser.user_metadata?.username || onlineUser.email;
    if (welcome) welcome.textContent = `Logged in as ${name}`;
}

document.getElementById("onlineRegister").addEventListener("click", async () => {
    if (onlineBusy) return;

    const email = document.getElementById("onlineEmail").value.trim();
    const password = document.getElementById("onlinePassword").value;
    const username = document.getElementById("onlineUsername").value.trim();

    if (!email || !password || !username) {
        onlineMessage("Enter your email, password and username.");
        return;
    }
    if (username.length < 3) {
        onlineMessage("Username must be at least 3 characters.");
        return;
    }
    if (password.length < 8) {
        onlineMessage("Password must have at least 8 characters.");
        return;
    }

    onlineBusy = true;
    onlineMessage("Creating your account...");

    try {
        const { data: existingName } = await supabaseClient
            .from("profiles")
            .select("id")
            .ilike("username", username)
            .maybeSingle();

        if (existingName) {
            throw new Error("That username is already taken.");
        }

        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: { data: { username } }
        });

        if (error) throw error;

        if (data.session && data.user) {
            onlineUser = data.user;
            await fetchOrCreateProfile(data.user);
            updateOnlineAccountUI();
            onlineMessage("Account created successfully!");
        } else {
            onlineMessage("Account created. Check your email to confirm it, then log in.");
        }
    } catch (error) {
        onlineMessage(error.message);
    } finally {
        onlineBusy = false;
    }
});

document.getElementById("onlineLogin").addEventListener("click", async () => {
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
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });
        if (error) throw error;

        onlineUser = data.user;
        await fetchOrCreateProfile(data.user);
        updateOnlineAccountUI();
        onlineMessage("Welcome back!");
    } catch (error) {
        onlineMessage(error.message);
    } finally {
        onlineBusy = false;
    }
});

document.getElementById("onlineLogout").addEventListener("click", async () => {
    try {
        await leaveOnlineRoom(true);
        await cancelRandomMatch();
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;

        onlineUser = null;
        onlineProfile = null;
        updateOnlineAccountUI();
        onlineMessage("You have logged out.");
    } catch (error) {
        onlineMessage("Logout failed: " + error.message);
    }
});

async function restoreOnlineSession() {
    try {
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) throw error;

        onlineUser = data.session?.user || null;
        if (onlineUser) {
            await fetchOrCreateProfile(onlineUser);
        }
        updateOnlineAccountUI();
    } catch (error) {
        onlineMessage("Session error: " + error.message);
    }
}

restoreOnlineSession();

supabaseClient.auth.onAuthStateChange(async (event, session) => {
    onlineUser = session?.user || null;
    if (onlineUser) {
        await fetchOrCreateProfile(onlineUser);
    }
    updateOnlineAccountUI();
});

/* -------------------- ONLINE CLOCK HELPERS -------------------- */

function stopMatchClock() {
    if (onlineClockInterval !== null) {
        clearInterval(onlineClockInterval);
        onlineClockInterval = null;
    }
}

function updateMatchClockUI() {
    const white = document.getElementById("onlineWhiteClock");
    const black = document.getElementById("onlineBlackClock");
    if (!white || !black || !activeRandomMatch) return;

    const elapsed = onlineClockStartedAt
        ? Math.max(0, (Date.now() - Date.parse(onlineClockStartedAt)) / 1000)
        : 0;

    const whiteTime = Math.max(0, onlineClockState.w - (currentTurn === "w" ? elapsed : 0));
    const blackTime = Math.max(0, onlineClockState.b - (currentTurn === "b" ? elapsed : 0));

    white.textContent = `⬜ ${onlinePlayers.w}: ${formatClock(whiteTime)}`;
    black.textContent = `⬛ ${onlinePlayers.b}: ${formatClock(blackTime)}`;

    white.classList.toggle("chess2-clock-active", currentTurn === "w");
    black.classList.toggle("chess2-clock-active", currentTurn === "b");
}

function startMatchClock(room) {
    stopMatchClock();
    if (!activeRandomMatch) return;

    onlineClockBase = Number(room.base_seconds) || activeRandomMatch.time.base;
    onlineClockIncrement = Number(room.increment_seconds) ?? activeRandomMatch.time.increment;
    onlineClockState = room.clock_state
        ? { w: Number(room.clock_state.w), b: Number(room.clock_state.b) }
        : { w: onlineClockBase, b: onlineClockBase };

    onlineClockStartedAt = room.turn_started_at || new Date().toISOString();
    onlineClockDisplay.style.display = "flex";
    updateMatchClockUI();

    onlineClockInterval = setInterval(() => {
        if (gameOver || gameMode !== "online" || !activeRandomMatch) {
            stopMatchClock();
            return;
        }

        const elapsed = Math.max(0, (Date.now() - Date.parse(onlineClockStartedAt)) / 1000);
        const remaining = Math.max(0, onlineClockState[currentTurn] - elapsed);
        updateMatchClockUI();

        if (remaining <= 0) {
            stopMatchClock();
            const loserColor = currentTurn;
            endGame(
                opponent(loserColor),
                `${loserColor === "w" ? "White" : "Black"} (${onlinePlayers[loserColor]}) ran out of time.`
            );
        }
    }, 200);
}

/* -------------------- ONLINE ROOM LIFECYCLE & SYNC -------------------- */

function stopOnlineListener() {
    if (onlineChannel) {
        supabaseClient.removeChannel(onlineChannel);
        onlineChannel = null;
    }
    if (onlineRoomPollInterval !== null) {
        clearInterval(onlineRoomPollInterval);
        onlineRoomPollInterval = null;
    }
}

async function leaveOnlineRoom(notifyServer = false) {
    const roomToLeave = onlineRoom;
    const colorToLeave = onlineColor;
    const wasPlaying = gameMode === "online" && !gameOver && roomToLeave;

    stopOnlineListener();
    stopMatchClock();
    onlineClockDisplay.style.display = "none";

    if (notifyServer && wasPlaying && onlineUser) {
        try {
            const winnerColor = colorToLeave ? opponent(colorToLeave) : null;
            await supabaseClient
                .from("game_rooms")
                .update({
                    status: "finished",
                    winner: winnerColor,
                    end_reason: `${onlinePlayers[colorToLeave] || "Opponent"} left the match.`,
                    updated_by: onlineUser.id,
                    updated_at: new Date().toISOString()
                })
                .eq("id", roomToLeave.id)
                .neq("status", "finished");

            if (winnerColor) {
                await submitAuthoritativeOnlineResult(
                    roomToLeave,
                    activeRandomMatch,
                    winnerColor,
                    `${onlinePlayers[colorToLeave] || "Opponent"} left the match.`
                );
            }
        } catch (err) {
            console.error("Error notifying room leave:", err);
        }
    }

    onlineRoom = null;
    onlineColor = null;
    activeRandomMatch = null;
    lastSyncedMoveNumber = 0;
    onlinePlayers = { w: "White", b: "Black" };

    if (gameMode === "online") {
        gameMode = "pass";
    }
    onlineMessage("You left the online game.");
}

async function startOnlineBoard(room) {
    if (!room || !onlineUser) return;

    stopClock();
    stopMatchClock();
    stopMatchmakingSearch();

    onlineRoom = room;

    // Authoritative color assignment directly from host_id / guest_id
    if (room.host_id === onlineUser.id) {
        onlineColor = "w";
    } else if (room.guest_id === onlineUser.id) {
        onlineColor = "b";
    } else {
        onlineMessage("You are not a participant in this room.");
        return;
    }

    onlinePlayers = await resolveRoomPlayerNames(room);

    if (room.category) {
        activeRandomMatch = {
            category: room.category,
            time: {
                label: room.time_control || "Blitz",
                base: Number(room.base_seconds) || 180,
                increment: Number(room.increment_seconds) || 0
            },
            roomId: room.id,
            roomCode: room.room_code,
            resultRecorded: false
        };
    } else {
        activeRandomMatch = null;
        onlineClockDisplay.style.display = "none";
    }

    gameMode = "online";
    passPlayTimerEnabled = false;
    clockDisplay.style.display = "none";

    board = Array.isArray(room.board_state) && room.board_state.length === 64
        ? room.board_state.map(piece => (piece ? { ...piece } : null))
        : createStartingBoard();

    currentTurn = room.current_turn === "b" ? "b" : "w";
    lastSyncedMoveNumber = Number(room.move_number) || 0;

    history = Array.isArray(room.move_history) ? [...room.move_history] : [];
    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;
    pendingPromotion = null;
    gameOver = room.status === "finished";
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

    showScreen(gameScreen);
    setGameTab("board");
    renderHistoryList();
    renderBoard();
    updateUI();

    if (activeRandomMatch) {
        startMatchClock(room);
        matchmakingMessage(
            `Match started: ${onlinePlayers.w} (White) vs ${onlinePlayers.b} (Black)!`
        );
    }

    addHistory(
        `Online match started: White (${onlinePlayers.w}) vs Black (${onlinePlayers.b}). You are ${onlineColor === "w" ? "White" : "Black"}.`
    );
    onlineMessage(
        `Connected! You are ${onlineColor === "w" ? "White" : "Black"} (${onlinePlayers[onlineColor]}).`
    );
}

function applyRemoteRoomUpdate(room) {
    if (!room || !onlineUser) return;

    onlineRoom = room;

    // Transition host (or reconnecting player) from waiting room into active game
    if (room.status === "playing" && gameMode !== "online") {
        startOnlineBoard(room);
        return;
    }

    if (gameMode !== "online") return;

    // Handle remote game completion (opponent resigned, timed out, or checkmated)
    if (room.status === "finished" && !gameOver) {
        if (Array.isArray(room.board_state) && room.board_state.length === 64) {
            board = room.board_state.map(p => (p ? { ...p } : null));
        }
        if (Array.isArray(room.move_history)) {
            history = [...room.move_history];
            renderHistoryList();
        }
        renderBoard();
        updateUI();

        const winner = room.winner || opponent(onlineColor);
        const reason = room.end_reason || "The online match has ended.";
        gameOver = true;
        stopMatchClock();
        const winnerLabel =
            winner === "draw"
                ? "Match Drawn!"
                : `${winner === "w" ? "White" : "Black"} (${onlinePlayers[winner]}) wins!`;
        if (statusText) statusText.textContent = winnerLabel;
        showMessage(winnerLabel, reason);
        fetchOrCreateProfile(onlineUser);
        return;
    }

    if (room.status !== "playing") return;

    const incomingMoveNum = Number(room.move_number) || 0;
    if (incomingMoveNum <= lastSyncedMoveNumber && room.updated_by === onlineUser.id) {
        return;
    }
    if (incomingMoveNum < lastSyncedMoveNumber) {
        return; // Prevent stale state overwrites
    }

    lastSyncedMoveNumber = incomingMoveNum;

    if (Array.isArray(room.board_state) && room.board_state.length === 64) {
        board = room.board_state.map(piece => (piece ? { ...piece } : null));
    }

    currentTurn = room.current_turn === "b" ? "b" : "w";

    if (Array.isArray(room.move_history)) {
        history = [...room.move_history];
        renderHistoryList();
    }

    if (activeRandomMatch && room.clock_state) {
        onlineClockState = {
            w: Number(room.clock_state.w),
            b: Number(room.clock_state.b)
        };
        if (room.turn_started_at) {
            onlineClockStartedAt = room.turn_started_at;
        }
        updateMatchClockUI();
    }

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    renderBoard();
    updateUI();
}

async function fetchLatestRoomState() {
    if (!onlineRoom || !onlineUser) return;
    try {
        const { data, error } = await supabaseClient
            .from("game_rooms")
            .select("*")
            .eq("id", onlineRoom.id)
            .maybeSingle();

        if (!error && data) {
            applyRemoteRoomUpdate(data);
        }
    } catch (err) {
        console.error("Failed to fetch latest room state:", err);
    }
}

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
                if (payload.new) {
                    applyRemoteRoomUpdate(payload.new);
                }
            }
        )
        .subscribe(status => {
            if (status === "SUBSCRIBED") {
                fetchLatestRoomState();
            }
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
                onlineMessage("Connection hiccup — syncing state...");
                fetchLatestRoomState();
            }
        });

    // Backup poll every 2.5s while waiting for opponent or recovering from drops
    onlineRoomPollInterval = setInterval(() => {
        if (!onlineRoom || gameOver) {
            clearInterval(onlineRoomPollInterval);
            onlineRoomPollInterval = null;
            return;
        }
        if (onlineRoom.status === "waiting" || document.visibilityState === "visible") {
            fetchLatestRoomState();
        }
    }, 2500);
}

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && onlineRoom && !gameOver) {
        fetchLatestRoomState();
    }
});

async function syncOnlineRoom(winner = null, endReason = null) {
    if (!onlineRoom || !onlineUser || !onlineColor) return;

    lastSyncedMoveNumber += 1;

    const payload = {
        board_state: board,
        current_turn: currentTurn,
        move_history: history,
        move_number: lastSyncedMoveNumber,
        updated_by: onlineUser.id,
        updated_at: new Date().toISOString(),
        status: gameOver ? "finished" : "playing"
    };

    if (winner) payload.winner = winner;
    if (endReason) payload.end_reason = endReason;

    if (activeRandomMatch) {
        payload.clock_state = onlineClockState;
        payload.turn_started_at = onlineClockStartedAt || new Date().toISOString();
    }

    try {
        const { error } = await supabaseClient
            .from("game_rooms")
            .update(payload)
            .eq("id", onlineRoom.id);

        if (error) {
            onlineMessage("Move sync failed: " + error.message);
        }
    } catch (error) {
        onlineMessage("Connection error while syncing move.");
    }
}

async function submitAuthoritativeOnlineResult(roomSnapshot, randomSnapshot, winner, reason) {
    if (!roomSnapshot || !onlineUser) return;
    if (randomSnapshot && randomSnapshot.resultRecorded) return;
    if (activeRandomMatch) activeRandomMatch.resultRecorded = true;

    try {
        const { error } = await supabaseClient.rpc("record_match_result", {
            p_room_id: roomSnapshot.id,
            p_winner: winner,
            p_reason: reason || "Match completed"
        });

        if (error) {
            console.error("Authoritative match result error:", error);
        }

        await fetchOrCreateProfile(onlineUser);

        if (randomSnapshot) {
            const won = winner === onlineColor;
            matchmakingMessage(
                `${winner === "draw" ? "Draw!" : won ? "Victory!" : "Defeat."} ` +
                `${randomSnapshot.category} ELO: ${getCategoryRating(randomSnapshot.category)}`
            );
        }
    } catch (err) {
        console.error("Failed to record match result:", err);
    }
}

/* -------------------- PRIVATE ROOM CREATE & JOIN -------------------- */

document.getElementById("createOnlineRoom").addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }
    if (onlineBusy) return;

    onlineBusy = true;
    onlineMessage("Creating private room...");

    try {
        await fetchOrCreateProfile(onlineUser);
        const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();

        const { data, error } = await supabaseClient
            .from("game_rooms")
            .insert({
                room_code: roomCode,
                host_id: onlineUser.id,
                guest_id: null,
                white_username: onlineProfile?.username || "White",
                black_username: null,
                status: "waiting",
                is_rated: false,
                board_state: createStartingBoard(),
                current_turn: "w",
                move_history: [],
                move_number: 0,
                updated_by: onlineUser.id
            })
            .select()
            .single();

        if (error) throw error;

        onlineRoom = data;
        onlineColor = "w";

        document.getElementById("onlineRoomCode").textContent = `ROOM: ${roomCode}`;
        onlineMessage("Waiting for your friend to enter the room code...");
        listenToOnlineRoom();
    } catch (error) {
        onlineMessage("Could not create room: " + error.message);
    } finally {
        onlineBusy = false;
    }
});

document.getElementById("joinOnlineRoom").addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }
    if (onlineBusy) return;

    const code = document.getElementById("joinRoomCode").value.trim().toUpperCase();
    if (!code) {
        onlineMessage("Enter a room code.");
        return;
    }

    onlineBusy = true;
    onlineMessage("Joining room...");

    try {
        await fetchOrCreateProfile(onlineUser);

        const { data, error } = await supabaseClient.rpc("join_game_room", {
            p_room_code: code
        });

        if (error) throw error;

        const room = Array.isArray(data) ? data[0] : data;
        if (!room) throw new Error("Room not found or already full.");

        await startOnlineBoard(room);
        listenToOnlineRoom();
    } catch (error) {
        onlineMessage("Could not join: " + error.message);
    } finally {
        onlineBusy = false;
    }
});

/* -------------------- RANDOM MATCHMAKING -------------------- */

const matchCategorySelect = document.getElementById("matchCategory");
const matchTimeSelect = document.getElementById("matchTimeControl");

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

matchCategorySelect.addEventListener("change", updateMatchTimeOptions);
updateMatchTimeOptions();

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
    const waitingRoomId = activeRandomMatch?.roomId;
    stopMatchmakingSearch();

    if (onlineUser) {
        try {
            await supabaseClient
                .from("matchmaking_queue")
                .delete()
                .eq("user_id", onlineUser.id)
                .eq("status", "waiting");

            if (waitingRoomId && gameMode !== "online") {
                await supabaseClient
                    .from("game_rooms")
                    .delete()
                    .eq("id", waitingRoomId)
                    .eq("status", "waiting");
                onlineRoom = null;
                onlineColor = null;
            }
        } catch (error) {
            console.error("Queue cancellation failed:", error);
        }
    }

    matchmakingMessage("Matchmaking cancelled.");
}

async function createRandomMatchRoom() {
    const category = activeRandomMatch.category;
    const time = activeRandomMatch.time;
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const initialClock = { w: time.base, b: time.base };
    const myRating = getCategoryRating(category);

    const { data, error } = await supabaseClient
        .from("game_rooms")
        .insert({
            room_code: roomCode,
            host_id: onlineUser.id,
            guest_id: null,
            white_username: onlineProfile?.username || "White",
            black_username: null,
            status: "waiting",
            is_rated: true,
            board_state: createStartingBoard(),
            current_turn: "w",
            move_history: [],
            move_number: 0,
            updated_by: onlineUser.id,
            category: category,
            time_control: time.label,
            base_seconds: time.base,
            increment_seconds: time.increment,
            clock_state: initialClock,
            turn_started_at: new Date().toISOString(),
            white_rating: myRating,
            black_rating: null
        })
        .select()
        .single();

    if (error) throw error;

    onlineRoom = data;
    onlineColor = "w";
    activeRandomMatch.roomCode = roomCode;
    activeRandomMatch.roomId = data.id;

    const { error: queueError } = await supabaseClient
        .from("matchmaking_queue")
        .insert({
            user_id: onlineUser.id,
            room_code: roomCode,
            category: category,
            time_control: time.label,
            rating: myRating,
            status: "waiting"
        });

    if (queueError) {
        await supabaseClient.from("game_rooms").delete().eq("id", data.id);
        throw queueError;
    }

    listenToOnlineRoom();
    matchmakingMessage(`Searching for a ${category} opponent... Your ELO: ${myRating}`);
}

async function joinRandomMatch(queueEntry) {
    if (!matchmakingActive || matchmakingSearching) return;
    matchmakingSearching = true;

    try {
        // Cancel our own waiting queue entry and room before joining opponent's room
        const myWaitingRoomId = activeRandomMatch?.roomId;
        await supabaseClient
            .from("matchmaking_queue")
            .delete()
            .eq("user_id", onlineUser.id)
            .eq("status", "waiting");

        if (myWaitingRoomId) {
            await supabaseClient
                .from("game_rooms")
                .delete()
                .eq("id", myWaitingRoomId)
                .eq("status", "waiting");
        }

        const { data: claimed, error: claimError } = await supabaseClient
            .from("matchmaking_queue")
            .update({
                status: "claimed",
                matched_user_id: onlineUser.id,
                matched_rating: getCategoryRating(activeRandomMatch.category)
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

        const { data, error } = await supabaseClient.rpc("join_game_room", {
            p_room_code: queueEntry.room_code
        });

        if (error) throw error;

        const room = Array.isArray(data) ? data[0] : data;
        if (!room) throw new Error("Could not join the matched room.");

        stopMatchmakingSearch();
        await startOnlineBoard(room);
        listenToOnlineRoom();
    } catch (error) {
        console.error("Match joining failed:", error);
        matchmakingSearching = false;
        matchmakingMessage("Could not join that match. Searching again...");
    }
}

async function searchForRandomOpponent() {
    if (!matchmakingActive || matchmakingSearching) return;

    // If our hosted room was already joined by someone else, start immediately
    if (onlineRoom && onlineRoom.status === "playing") {
        stopMatchmakingSearch();
        await startOnlineBoard(onlineRoom);
        return;
    }

    if (Date.now() - matchmakingStartedAt >= 60000) {
        await cancelRandomMatch();
        matchmakingMessage("Matchmaking cancelled — No players found.");
        return;
    }

    matchmakingSearching = true;

    try {
        const category = activeRandomMatch.category;
        const rating = getCategoryRating(category);

        const { data, error } = await supabaseClient
            .from("matchmaking_queue")
            .select("*")
            .eq("category", category)
            .eq("time_control", activeRandomMatch.time.label)
            .eq("status", "waiting")
            .neq("user_id", onlineUser.id)
            .gte("rating", Math.max(100, rating - 250))
            .lte("rating", rating + 250)
            .order("created_at", { ascending: true })
            .limit(5);

        if (error) throw error;

        matchmakingSearching = false;

        if (data && data.length > 0) {
            await joinRandomMatch(data[0]);
            return;
        }

        matchmakingMessage(`Searching for a ${category} opponent... Your ELO: ${rating}`);
    } catch (error) {
        matchmakingSearching = false;
        console.error("Matchmaking search failed:", error);
        matchmakingMessage("Connection problem while searching for opponents.");
    }
}

async function startRandomMatchmaking() {
    if (!onlineUser) {
        matchmakingMessage("Log in before searching for opponents.");
        return;
    }
    if (matchmakingActive || onlineBusy) return;
    if (gameMode === "online" && onlineRoom && !gameOver) {
        matchmakingMessage("Leave your current online game first.");
        return;
    }

    const category = matchCategorySelect.value;
    const timeIndex = Number(matchTimeSelect.value);
    const time = CHESS2_MATCH_TYPES[category]?.times[timeIndex];
    if (!time) return;

    onlineBusy = true;

    try {
        await fetchOrCreateProfile(onlineUser);

        // Clean up any stale waiting entries for this user
        await supabaseClient
            .from("matchmaking_queue")
            .delete()
            .eq("user_id", onlineUser.id)
            .eq("status", "waiting");

        activeRandomMatch = {
            category,
            time,
            resultRecorded: false,
            roomId: null,
            roomCode: null
        };

        matchmakingActive = true;
        matchmakingStartedAt = Date.now();

        document.getElementById("findRandomMatch").style.display = "none";
        document.getElementById("cancelRandomMatch").style.display = "block";
        matchmakingMessage("Entering matchmaking...");

        await createRandomMatchRoom();
        await searchForRandomOpponent();

        if (matchmakingActive) {
            matchmakingInterval = setInterval(searchForRandomOpponent, 2000);
        }
    } catch (error) {
        console.error("Could not start matchmaking:", error);
        stopMatchmakingSearch();
        matchmakingMessage("Could not enter matchmaking: " + error.message);
    } finally {
        onlineBusy = false;
    }
}

document.getElementById("findRandomMatch").addEventListener("click", startRandomMatchmaking);
document.getElementById("cancelRandomMatch").addEventListener("click", cancelRandomMatch);

/* -------------------- CLOUD BOARD SAVE / LOAD -------------------- */

document.getElementById("onlineSaveButton").addEventListener("click", async () => {
    if (!onlineUser) {
        onlineMessage("Log in first.");
        return;
    }
    if (!board.length) {
        onlineMessage("There is no game to save.");
        return;
    }

    try {
        onlineMessage("Saving board to cloud...");
        const saveData = {
            board_state: board,
            current_turn: currentTurn,
            move_history: history,
            game_mode: "pass",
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
        onlineMessage("Board saved to the cloud!");
    } catch (error) {
        onlineMessage("Save failed: " + error.message);
    }
});

document.getElementById("onlineLoadButton").addEventListener("click", async () => {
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
        if (!Array.isArray(save.board_state) || save.board_state.length !== 64) {
            throw new Error("The saved board is invalid.");
        }

        await leaveOnlineRoom(true);
        stopClock();

        board = save.board_state.map(piece => (piece ? { ...piece } : null));
        currentTurn = save.current_turn === "b" ? "b" : "w";
        history = Array.isArray(save.move_history) ? save.move_history : [];
        onlinePlayers = { w: "White", b: "Black" };

        gameMode = "pass";
        gameOver = false;
        selectedSquare = null;
        legalMoves = [];
        chainContinuation = null;
        lastMove = null;

        showScreen(gameScreen);
        setGameTab("board");
        renderHistoryList();
        renderBoard();
        updateUI();

        onlineMessage("Cloud save loaded!");
    } catch (error) {
        onlineMessage("Load failed: " + error.message);
    }
});

console.log("Chess2 complete integrated script loaded.");
