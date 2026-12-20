
"use strict";

/* =========================================================
   CHESS2 — COMPLETE GAME SCRIPT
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

/* -------------------- GAME SETTINGS -------------------- */

const DIFFICULTIES = [
    { name: "Beginner", rating: 250, depth: 1 },
    { name: "Wannabe", rating: 450, depth: 1 },
    { name: "Intermediate", rating: 750, depth: 2 },
    { name: "Pro", rating: 1500, depth: 2 },
    { name: "Grandmaster", rating: 2500, depth: 3 }
];

const PROMOTION_TYPES = [
    "QUEEN",
    "ROOK",
    "BISHOP",
    "KNIGHT",
    "CHAIN",
    "DRAGON"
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
        KING: "♔",
        QUEEN: "♕",
        ROOK: "♖",
        BISHOP: "♗",
        KNIGHT: "♘",
        CHAIN: "♘",
        DRAGON: "♞",
        SNIPER: "♗",
        TANK: "♖",
        PAWN: "♙"
    },
    b: {
        KING: "♚",
        QUEEN: "♛",
        ROOK: "♜",
        BISHOP: "♝",
        KNIGHT: "♞",
        CHAIN: "♞",
        DRAGON: "♘",
        SNIPER: "♝",
        TANK: "♜",
        PAWN: "♟"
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
let moveNumber = 1;
let history = [];
let playerRating = 1000;
let aiThinking = false;
let lastMove = null;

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

function cloneState(source) {
    return {
        board: cloneBoard(source.board),
        turn: source.turn,
        gameOver: source.gameOver
    };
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
        const p = source[i];
        if (p && p.color === color && p.type === "KING") {
            return i;
        }
    }
    return -1;
}

function countPieces(source, color) {
    return source.filter(p => p && p.color === color).length;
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

/* -------------------- STARTING POSITION -------------------- */

function createStartingBoard() {
    const result = Array(64).fill(null);

    const backRank = [
        "TANK",
        "CHAIN",
        "SNIPER",
        "QUEEN",
        "KING",
        "SNIPER",
        "DRAGON",
        "TANK"
    ];

    for (let col = 0; col < 8; col++) {
        result[col] = makePiece(backRank[col], "b");
        result[8 + col] = makePiece("PAWN", "b");

        result[48 + col] = makePiece("PAWN", "w");
        result[56 + col] = makePiece(backRank[col], "w");
    }

    return result;
}

/* -------------------- ATTACK GENERATION -------------------- */

function addRayMoves(source, index, directions, moves, attacksOnly = false) {
    const row = Math.floor(index / 8);
    const col = index % 8;
    const piece = source[index];

    for (const [dr, dc] of directions) {
        let r = row + dr;
        let c = col + dc;

        while (inside(r, c)) {
            const target = pieceAt(source, r, c);

            if (!attacksOnly) {
                if (!target) {
                    moves.push({ from: index, to: r * 8 + c });
                } else {
                    if (target.color !== piece.color) {
                        moves.push({ from: index, to: r * 8 + c });
                    }
                    break;
                }
            } else {
                if (target) {
                    if (target.color !== piece.color) {
                        moves.push({ from: index, to: r * 8 + c });
                    }
                    break;
                }
                moves.push({ from: index, to: r * 8 + c });
            }

            r += dr;
            c += dc;
        }
    }
}

const ROOK_DIRS = [
    [1, 0], [-1, 0], [0, 1], [0, -1]
];

const BISHOP_DIRS = [
    [1, 1], [1, -1], [-1, 1], [-1, -1]
];

const KNIGHT_DIRS = [
    [2, 1], [2, -1], [-2, 1], [-2, -1],
    [1, 2], [1, -2], [-1, 2], [-1, -2]
];

function generatePseudoMoves(source, index, options = {}) {
    const attacksOnly = !!options.attacksOnly;
    const piece = source[index];
    if (!piece) return [];

    const row = Math.floor(index / 8);
    const col = index % 8;
    const moves = [];

    const addStep = (r, c) => {
        if (!inside(r, c)) return;
        const target = pieceAt(source, r, c);

        if (attacksOnly) {
            if (!target || target.color !== piece.color) {
                moves.push({ from: index, to: r * 8 + c });
            }
        } else if (!target || target.color !== piece.color) {
            moves.push({ from: index, to: r * 8 + c });
        }
    };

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
                if (row === startRow && !pieceAt(source, twoRow, col)) {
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
            addRayMoves(source, index, ROOK_DIRS, moves, attacksOnly);
            break;

        case "BISHOP":
            addRayMoves(source, index, BISHOP_DIRS, moves, attacksOnly);
            break;

        case "QUEEN":
            addRayMoves(
                source,
                index,
                [...ROOK_DIRS, ...BISHOP_DIRS],
                moves,
                attacksOnly
            );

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
            addRayMoves(source, index, BISHOP_DIRS, moves, attacksOnly);
            for (const [dr, dc] of KNIGHT_DIRS) {
                addStep(row + dr, col + dc);
            }
            break;

        case "SNIPER":
            addRayMoves(source, index, BISHOP_DIRS, moves, attacksOnly);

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
            addRayMoves(source, index, ROOK_DIRS, moves, attacksOnly);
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

        const moves = generatePseudoMoves(source, i, {
            attacksOnly: true
        });

        if (moves.some(move => move.to === targetIndex)) {
            return true;
        }

        if (piece.type === "SNIPER" && piece.cooldown <= 0) {
            const dr = targetRow - Math.floor(i / 8);
            const dc = targetCol - (i % 8);

            if (
                Math.abs(dr) === Math.abs(dc) &&
                Math.abs(dr) >= 5
            ) {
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

        const distance = Math.abs(Math.floor(i / 8) - 0) +
            Math.abs(i % 8 - 0);

        candidates.push({
            index: i,
            distance,
            isPawn: piece.type === "PAWN"
        });
    }

    if (candidates.length === 0) return false;

    let pawns = candidates.filter(c => c.isPawn);
    let pool = pawns.length ? pawns : candidates;

    const kingRow = color === "w" ? 7 : 0;
    const kingCol = 4;

    pool = pool.map(c => ({
        ...c,
        distance:
            Math.abs(Math.floor(c.index / 8) - kingRow) +
            Math.abs(c.index % 8 - kingCol)
    }));

    const nearestDistance = Math.min(...pool.map(c => c.distance));
    const nearest = pool.filter(c => c.distance === nearestDistance);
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

function applyMove(source, move, doCooldown = true) {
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

    if (captured && captured.type === "KING") {
        performSuccession(result, captured.color);
    }

    return result;
}

function applySmash(source, index) {
    const result = cloneBoard(source);
    const tank = result[index];

    if (!tank || tank.type !== "TANK" || tank.cooldown > 0) {
        return result;
    }

    const targets = tankSmashTargets(source, index);

    for (const targetIndex of targets) {
        const target = result[targetIndex];
        if (target && target.color !== tank.color) {
            const capturedColor = target.color;
            const wasKing = target.type === "KING";
            result[targetIndex] = null;

            if (wasKing) {
                performSuccession(result, capturedColor);
            }
        }
    }

    tank.cooldown = 6;
    decrementCooldowns(result, tank.color);

    return result;
}

/* -------------------- LEGAL MOVE FILTER -------------------- */

function getLegalMoves(source, color, onlyFrom = null) {
    const allMoves = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];
        if (!piece || piece.color !== color) continue;
        if (onlyFrom !== null && onlyFrom !== i) continue;

        const pseudo = generatePseudoMoves(source, i);

        for (const move of pseudo) {
            const result = applyMove(source, move, false);

            if (!isInCheck(result, color)) {
                allMoves.push(move);
            }
        }
    }

    return allMoves;
}

function getLegalSmashes(source, color) {
    const actions = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];
        if (!piece || piece.color !== color || piece.type !== "TANK") {
            continue;
        }

        if (piece.cooldown > 0) continue;

        const targets = tankSmashTargets(source, i);
        if (targets.length === 0) continue;

        const result = applySmash(source, i);

        if (!isInCheck(result, color)) {
            actions.push({ type: "smash", index: i, targets });
        }
    }

    return actions;
}

/* -------------------- PROMOTION -------------------- */

function promotionRank(color) {
    return color === "w" ? 0 : 7;
}

function promotePiece(source, index, type) {
    const piece = source[index];
    if (!piece || piece.type !== "PAWN") return;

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

        if (isInCheck(test, opponent(color))) {
            score += 30;
        }

        if (isInCheck(test, color)) {
            score -= 1000;
        }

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
        button.addEventListener("click", () => {
            finishPromotion(type);
        });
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

/* -------------------- GAME TURN CONTROL -------------------- */

function finishTurn() {
    const previousTurn = currentTurn;

    decrementCooldowns(board, previousTurn);
    currentTurn = opponent(currentTurn);

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    renderBoard();
    updateUI();

    const enemyPieces = countPieces(board, currentTurn);

    if (enemyPieces === 0) {
        endGame(opponent(currentTurn), "The opposing side has no pieces remaining.");
        return;
    }

    const moves = getLegalMoves(board, currentTurn);
    const smashes = getLegalSmashes(board, currentTurn);

    if (isInCheck(board, currentTurn) && moves.length === 0 && smashes.length === 0) {
        const survived = performSuccession(board, currentTurn);

        if (!survived) {
            endGame(opponent(currentTurn), "Royal Succession could not take place.");
            return;
        }

        addHistory(`${currentTurn === "w" ? "White" : "Black"} activated Royal Succession.`);
        renderBoard();
        updateUI();
    }

    if (countPieces(board, currentTurn) === 0) {
        endGame(opponent(currentTurn), "All opposing pieces have been captured.");
        return;
    }

    if (gameMode === "ai" && currentTurn === "b" && !gameOver) {
        setTimeout(makeAIMove, 450);
    }
}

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

function endGame(winner, reason) {
    gameOver = true;

    const winnerName = winner === "w" ? "White" : "Black";

    statusText.textContent = `${winnerName} wins!`;
    showMessage(`${winnerName} wins!`, reason);

    if (gameMode === "ai") {
        updatePlayerRating(winner === "w");
    }
}

/* -------------------- RATING -------------------- */

function updatePlayerRating(playerWon) {
    const expected = 1 / (1 + Math.pow(10, (aiDifficulty.rating - playerRating) / 400));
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
            legalMoves = getLegalMoves(board, currentTurn, index)
                .filter(move => board[move.to]);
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

function executePlayerMove(move) {
    const movingPiece = board[move.from];
    if (!movingPiece) return;

    const wasChain = movingPiece.type === "CHAIN";
    const captured = board[move.to];

    board = applyMove(board, move, false);
    lastMove = move;

    addHistory(
        `${movingPiece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[movingPiece.type]}: ${squareName(Math.floor(move.from / 8), move.from % 8)} → ${squareName(Math.floor(move.to / 8), move.to % 8)}`
    );

    selectedSquare = null;
    legalMoves = [];

    if (
        board[move.to] &&
        board[move.to].type === "PAWN" &&
        Math.floor(move.to / 8) === promotionRank(board[move.to].color)
    ) {
        if (gameMode === "ai" && board[move.to].color === "b") {
            const choice = evaluatePromotionChoice(board, move.to, "b");
            promotePiece(board, move.to, choice);
            addHistory(`AI promoted to ${PIECE_NAMES[choice]}.`);
        } else {
            renderBoard();
            showPromotion(move.to, board[move.to].color);
            return;
        }
    }

    renderBoard();

    if (wasChain && captured) {
        const followUps = getLegalMoves(board, currentTurn, move.to)
            .filter(nextMove => board[nextMove.to]);

        if (followUps.length > 0) {
            chainContinuation = move.to;
            selectedSquare = move.to;
            legalMoves = followUps;
            statusText.textContent = "Chain Knight: choose another capture!";
            renderBoard();
            return;
        }
    }

    finishTurn();
}

/* -------------------- ABILITIES -------------------- */

function useTankSmash(index) {
    if (gameOver || aiThinking) return;

    const tank = board[index];
    if (!tank || tank.type !== "TANK" || tank.color !== currentTurn) return;

    const actions = getLegalSmashes(board, currentTurn);
    const action = actions.find(a => a.index === index);

    if (!action) {
        statusText.textContent = "That Tank cannot use Smash right now.";
        return;
    }

    board = applySmash(board, index);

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

        button.disabled = piece.cooldown > 0 ||
            !getLegalSmashes(board, currentTurn).some(a => a.index === selectedSquare);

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
            square.className = "square " +
                ((row + col) % 2 === 0 ? "light" : "dark");

            if (selectedSquare === index) {
                square.classList.add("selected");
            }

            const move = legalMoves.find(m => m.to === index);
            if (move) {
                square.classList.add(
                    board[index] ? "capture-move" : "legal-move"
                );
            }

            if (lastMove && (lastMove.from === index || lastMove.to === index)) {
                square.classList.add("last-move");
            }

            const piece = board[index];

            if (piece) {
                const symbol = document.createElement("span");
                symbol.className = `piece ${piece.color === "w" ? "white-piece" : "black-piece"}`;
                symbol.textContent = SYMBOLS[piece.color][piece.type] || "?";
                symbol.title = `${piece.color === "w" ? "White" : "Black"} ${PIECE_NAMES[piece.type]}`;

                square.appendChild(symbol);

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

function updateUI() {
    if (turnLabel) {
        turnLabel.textContent = currentTurn === "w"
            ? "White to move"
            : "Black to move";
    }

    if (whiteLabel) {
        whiteLabel.textContent = `White pieces: ${countPieces(board, "w")}`;
    }

    if (blackLabel) {
        blackLabel.textContent = `Black pieces: ${countPieces(board, "b")}`;
    }

    if (selectedText) {
        selectedText.textContent = selectedSquare === null
            ? "Select a piece"
            : `Selected: ${PIECE_NAMES[board[selectedSquare]?.type] || "Piece"}`;
    }

    if (!gameOver && statusText) {
        if (isInCheck(board, currentTurn)) {
            statusText.textContent = "King under attack! Protect your King.";
        } else {
            statusText.textContent = "Capture every enemy piece to win.";
        }
    }

    renderAbilityButtons();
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
        return applySmash(source, action.index);
    }

    const result = applyMove(source, action.move, true);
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

function minimax(source, depth, maximizing, alpha, beta) {
    if (depth <= 0) return evaluateBoard(source);

    const color = maximizing ? "b" : "w";
    const actions = getAllAIActions(source, color);

    if (actions.length === 0) {
        if (isInCheck(source, color)) {
            return maximizing ? -9000 : 9000;
        }
        return evaluateBoard(source);
    }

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
    if (actions.length === 0) return null;

    let bestAction = null;
    let bestScore = -Infinity;

    const depth = aiDifficulty.depth;

    for (const action of actions) {
        const next = applyAIAction(board, action);
        let score = minimax(next, depth - 1, false, -Infinity, Infinity);

        score += Math.random() * (
            aiDifficulty.name === "Beginner" ? 100 :
            aiDifficulty.name === "Wannabe" ? 55 :
            aiDifficulty.name === "Intermediate" ? 25 :
            aiDifficulty.name === "Pro" ? 8 : 2
        );

        if (score > bestScore) {
            bestScore = score;
            bestAction = action;
        }
    }

    return bestAction;
}

function makeAIMove() {
    if (gameOver || currentTurn !== "b" || aiThinking) return;

    aiThinking = true;
    statusText.textContent = `${aiDifficulty.name} AI is thinking...`;

    setTimeout(() => {
        const action = chooseAIMove();

        if (!action) {
            aiThinking = false;

            if (isInCheck(board, "b")) {
                const survived = performSuccession(board, "b");
                if (!survived) {
                    endGame("w", "The AI could not complete Royal Succession.");
                    return;
                }
            }

            finishTurn();
            return;
        }

        if (action.type === "smash") {
            const tank = board[action.index];
            board = applySmash(board, action.index);

            addHistory("Black Tank used SMASH.");
            renderBoard();

            aiThinking = false;
            finishTurn();
            return;
        }

        const move = action.move;
        const movingPiece = board[move.from];

        if (!movingPiece) {
            aiThinking = false;
            return;
        }

        const captured = board[move.to];

        board = applyMove(board, move, false);
        lastMove = move;

        addHistory(
            `Black ${PIECE_NAMES[movingPiece.type]}: ${squareName(Math.floor(move.from / 8), move.from % 8)} → ${squareName(Math.floor(move.to / 8), move.to % 8)}`
        );

        if (
            board[move.to] &&
            board[move.to].type === "PAWN" &&
            Math.floor(move.to / 8) === 7
        ) {
            const choice = evaluatePromotionChoice(board, move.to, "b");
            promotePiece(board, move.to, choice);
            addHistory(`AI promoted to ${PIECE_NAMES[choice]}.`);
        }

        renderBoard();
        aiThinking = false;

        if (movingPiece.type === "CHAIN" && captured) {
            const followUps = getLegalMoves(board, "b", move.to)
                .filter(nextMove => board[nextMove.to]);

            if (followUps.length > 0) {
                const nextCapture = followUps[Math.floor(Math.random() * followUps.length)];
                chainContinuation = move.to;

                setTimeout(() => {
                    if (gameOver) return;

                    const chainPiece = board[nextCapture.from];
                    const chainCaptured = board[nextCapture.to];

                    board = applyMove(board, nextCapture, false);
                    lastMove = nextCapture;

                    addHistory("Black Chain Knight continued its capture.");
                    renderBoard();

                    if (
                        chainPiece &&
                        chainPiece.type === "CHAIN" &&
                        chainCaptured
                    ) {
                        const more = getLegalMoves(board, "b", nextCapture.to)
                            .filter(nextMove => board[nextMove.to]);

                        if (more.length > 0) {
                            chainContinuation = nextCapture.to;
                            const extra = more[0];

                            const extraPiece = board[extra.from];
                            board = applyMove(board, extra, false);

                            addHistory("Black Chain Knight made another capture.");
                            renderBoard();
                        }
                    }

                    chainContinuation = null;
                    finishTurn();
                }, 350);

                return;
            }
        }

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
    gameMode = mode;
    aiDifficulty = difficulty || DIFFICULTIES[0];

    board = createStartingBoard();
    currentTurn = "w";
    selectedSquare = null;
    legalMoves = [];
    gameOver = false;
    pendingPromotion = null;
    chainContinuation = null;
    moveNumber = 1;
    history = [];
    lastMove = null;
    aiThinking = false;

    hideMessage();

    if (promotionModal) {
        promotionModal.classList.add("hidden");
        promotionModal.style.display = "none";
    }

    if (moveHistory) moveHistory.innerHTML = "";

    showScreen(gameScreen);
    renderBoard();
    updateUI();

    addHistory("New game started.");

    if (gameMode === "ai") {
        addHistory(`Playing against ${aiDifficulty.name} AI (${aiDifficulty.rating} target rating).`);
    }
}

if (passPlayButton) {
    passPlayButton.addEventListener("click", () => {
        startGame("pass");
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
        gameOver = true;
        aiThinking = false;
        showScreen(homeScreen);
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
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

    const existing = difficultyScreen.querySelectorAll("[data-difficulty]");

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
            button.textContent = `${difficulty.name} — ${difficulty.rating}`;
            button.dataset.difficulty = index;
            button.addEventListener("click", () => {
                startGame("ai", difficulty);
            });
            container.appendChild(button);
        });

        difficultyScreen.appendChild(container);
    }
}

/* -------------------- INITIALISE -------------------- */

setupDifficultyButtons();
showScreen(homeScreen);
