
"use strict";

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

/* -------------------- GAME SETTINGS -------------------- */

const DIFFICULTIES = [
    { name: "Beginner", rating: 250, depth: 1, randomness: 100 },
    { name: "Wannabe", rating: 450, depth: 1, randomness: 55 },
    { name: "Intermediate", rating: 750, depth: 2, randomness: 25 },
    { name: "Pro", rating: 1500, depth: 2, randomness: 8 },
    { name: "Grandmaster", rating: 2500, depth: 3, randomness: 2 }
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

/* -------------------- MOVEMENT DIRECTIONS -------------------- */

const ROOK_DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
];

const BISHOP_DIRS = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
];

const KNIGHT_DIRS = [
    [2, 1],
    [2, -1],
    [-2, 1],
    [-2, -1],
    [1, 2],
    [1, -2],
    [-1, 2],
    [-1, -2]
];

/* -------------------- MOVE GENERATION -------------------- */

function addRayMoves(source, index, directions, moves, attacksOnly = false) {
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
            moves.push({
                from: index,
                to: r * 8 + c
            });
        }
    }

    switch (piece.type) {
        case "PAWN": {
            const direction = piece.color === "w" ? -1 : 1;
            const startRow = piece.color === "w" ? 6 : 1;

            // Pawns attack diagonally only.
            if (attacksOnly) {
                addStep(row + direction, col - 1);
                addStep(row + direction, col + 1);
                break;
            }

            const oneRow = row + direction;

            if (
                inside(oneRow, col) &&
                !pieceAt(source, oneRow, col)
            ) {
                moves.push({
                    from: index,
                    to: oneRow * 8 + col
                });

                const twoRow = row + direction * 2;

                if (
                    row === startRow &&
                    inside(twoRow, col) &&
                    !pieceAt(source, twoRow, col)
                ) {
                    moves.push({
                        from: index,
                        to: twoRow * 8 + col
                    });
                }
            }

            for (const dc of [-1, 1]) {
                const r = row + direction;
                const c = col + dc;

                if (!inside(r, c)) continue;

                const target = pieceAt(source, r, c);

                if (target && target.color !== piece.color) {
                    moves.push({
                        from: index,
                        to: r * 8 + c
                    });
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
            addRayMoves(
                source,
                index,
                [...ROOK_DIRS, ...BISHOP_DIRS],
                moves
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

    if (
        !piece ||
        piece.type !== "TANK" ||
        piece.cooldown > 0
    ) {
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

        // Tank Smash threatens all eight adjacent squares.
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

        // Sniper's special long-distance diagonal attack.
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

    return isSquareAttacked(
        source,
        kingIndex,
        opponent(color)
    );
}

/* -------------------- ROYAL SUCCESSION -------------------- */

function performSuccession(source, color) {
    // A side that already has a King cannot have another succession.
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

    if (candidates.length === 0) return false;

    // Pawns take priority. If there are no Pawns,
    // any remaining friendly piece can become King.
    const pawns = candidates.filter(candidate => candidate.isPawn);
    const pool = pawns.length > 0 ? pawns : candidates;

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

function decrementCooldowns(source, color) {
    for (const piece of source) {
        if (
            piece &&
            piece.color === color &&
            piece.cooldown > 0
        ) {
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

    if (
        !tank ||
        tank.type !== "TANK" ||
        tank.cooldown > 0
    ) {
        return result;
    }

    const targets = tankSmashTargets(source, index);

    for (const targetIndex of targets) {
        const target = result[targetIndex];

        if (!target || target.color === tank.color) continue;

        const capturedColor = target.color;
        const wasKing = target.type === "KING";

        result[targetIndex] = null;

        if (wasKing) {
            performSuccession(result, capturedColor);
        }
    }

    // finishTurn handles the first cooldown reduction.
    tank.cooldown = 6;

    return result;
}

/* -------------------- LEGAL MOVE FILTER -------------------- */

function getLegalMoves(source, color, onlyFrom = null) {
    const allMoves = [];

    for (let i = 0; i < 64; i++) {
        const piece = source[i];

        if (!piece || piece.color !== color) continue;
        if (onlyFrom !== null && onlyFrom !== i) continue;

        const pseudoMoves = generatePseudoMoves(source, i);

        for (const move of pseudoMoves) {
            const result = applyMove(source, move, false);

            // The moving side's King must be safe after the move.
            // This also allows a King capture when it genuinely
            // removes the attack against the moving side's King.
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

        if (
            !piece ||
            piece.color !== color ||
            piece.type !== "TANK" ||
            piece.cooldown > 0
        ) {
            continue;
        }

        const targets = tankSmashTargets(source, i);

        if (targets.length === 0) continue;

        const result = applySmash(source, i);

        if (!isInCheck(result, color)) {
            actions.push({
                type: "smash",
                index: i,
                targets
            });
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

    if (!PROMOTION_TYPES.includes(type)) {
        type = "QUEEN";
    }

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

    addHistory(
        `${color === "w" ? "White" : "Black"} promoted to ${PIECE_NAMES[type]}.`
    );

    finishTurn();
}

/* -------------------- GAME TURN CONTROL -------------------- */

function finishTurn() {
    const previousTurn = currentTurn;

    // Cooldowns decrease once after the owner's turn.
    decrementCooldowns(board, previousTurn);

    currentTurn = opponent(currentTurn);

    selectedSquare = null;
    legalMoves = [];
    chainContinuation = null;

    renderBoard();
    updateUI();

    if (countPieces(board, currentTurn) === 0) {
        endGame(
            opponent(currentTurn),
            "The opposing side has no pieces remaining."
        );
        return;
    }

    const moves = getLegalMoves(board, currentTurn);
    const smashes = getLegalSmashes(board, currentTurn);

    // Check is not automatically a loss. The game is based on
    // capturing every enemy piece, and Kings can be captured.
    // However, a side with no legal response cannot continue.
    if (isInCheck(board, currentTurn) &&
        moves.length === 0 &&
        smashes.length === 0) {

        endGame(
            opponent(currentTurn),
            "The King is under attack and no legal move can protect it."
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
            .map(item =>
                `<div class="history-item">${escapeHTML(item)}</div>`
            )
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
        1 + Math.pow(
            10,
            (aiDifficulty.rating - playerRating) / 400
        )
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

    if (gameMode === "ai" && currentTurn === "b") {
        return;
    }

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

            legalMoves = getLegalMoves(
                board,
                currentTurn,
                index
            );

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

    const matchingMove = legalMoves.find(
        move => move.to === index
    );

    if (matchingMove) {
        executePlayerMove(matchingMove);
        return;
    }

    if (piece && piece.color === currentTurn) {
        selectedSquare = index;

        legalMoves = getLegalMoves(
            board,
            currentTurn,
            index
        );

        renderBoard();
    } else {
        selectedSquare = null;
        legalMoves = [];
        renderBoard();
    }
}

function attemptMove(index) {
    const matchingMove = legalMoves.find(
        move => move.to === index
    );

    if (matchingMove) {
        executePlayerMove(matchingMove);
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
            const choice = evaluatePromotionChoice(
                board,
                move.to,
                "b"
            );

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

        statusText.textContent =
            "Chain Knight: choose another capture!";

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
    ) {
        return;
    }

    const actions = getLegalSmashes(board, currentTurn);

    const action = actions.find(
        item => item.index === index
    );

    if (!action) {
        statusText.textContent =
            "That Tank cannot use Smash right now.";
        return;
    }

    board = applySmash(board, index);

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
            !getLegalSmashes(
                board,
                currentTurn
            ).some(action => action.index === selectedSquare);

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
                "square " +
                ((row + col) % 2 === 0 ? "light" : "dark");

            if (selectedSquare === index) {
                square.classList.add("selected");
            }

            const move = legalMoves.find(
                item => item.to === index
            );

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
                    `piece-wrapper ${
                        piece.color === "w"
                            ? "white-piece"
                            : "black-piece"
                    }`;

                const symbol = document.createElement("span");

                symbol.className =
                    `piece piece-${piece.type.toLowerCase()}`;

                // Dragon gets its own recognisable appearance.
                if (piece.type === "DRAGON") {
                    symbol.textContent = "🐉";
                } else {
                    symbol.textContent =
                        SYMBOLS[piece.color][piece.type] || "?";
                }

                wrapper.appendChild(symbol);

                // Add visual accessories to special pieces.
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

            square.addEventListener("click", () => {
                selectSquare(index);
            });

            boardElement.appendChild(square);
        }
    }

    renderAbilityButtons();
}

/* -------------------- UI -------------------- */

function updateUI() {
    if (turnLabel) {
        turnLabel.textContent =
            currentTurn === "w"
                ? "White to move"
                : "Black to move";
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
                : `Selected: ${
                    PIECE_NAMES[board[selectedSquare]?.type] || "Piece"
                }`;
    }

    if (!gameOver && statusText) {
        if (isInCheck(board, currentTurn)) {
            statusText.textContent =
                "King under attack! Protect your King.";
        } else {
            statusText.textContent =
                "Capture every enemy piece to win.";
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
        const result = applySmash(source, action.index);
        const tank = result[action.index];

        if (tank) {
            decrementCooldowns(result, tank.color);
        }

        return result;
    }

    const result = applyMove(source, action.move, true);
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
    if (depth <= 0) {
        return evaluateBoard(source);
    }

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

    if (actions.length === 0) return null;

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

        if (followUps.length === 0) break;

        // Prefer the capture with the highest-value target.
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

        board = applyMove(board, move, false);
        lastMove = move;

        captureCount++;

        addHistory(
            `Black Chain Knight continued its capture to ` +
            `${squareName(Math.floor(move.to / 8), move.to % 8)}.`
        );

        renderBoard();

        currentIndex = move.to;

        // Safety limit in case a future rule change creates
        // an unexpectedly long chain.
        if (captureCount >= 64) break;
    }
}

/* -------------------- AI TURN -------------------- */

function makeAIMove() {
    if (gameOver || currentTurn !== "b" || aiThinking) return;

    aiThinking = true;

    statusText.textContent =
        `${aiDifficulty.name} AI is thinking...`;

    setTimeout(() => {
        if (gameOver || currentTurn !== "b") {
            aiThinking = false;
            return;
        }

        const action = chooseAIMove();

        if (!action) {
            aiThinking = false;

            if (isInCheck(board, "b")) {
                endGame(
                    "w",
                    "The AI has no legal move to protect its King."
                );
            } else {
                endGame(
                    "w",
                    "The AI has no legal moves remaining."
                );
            }

            return;
        }

        if (action.type === "smash") {
            board = applySmash(board, action.index);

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

        board = applyMove(board, move, false);
        lastMove = move;

        addHistory(
            `Black ${PIECE_NAMES[movingPiece.type]}: ` +
            `${squareName(Math.floor(move.from / 8), move.from % 8)} → ` +
            `${squareName(Math.floor(move.to / 8), move.to % 8)}`
        );

        const movedPiece = board[move.to];

        // AI selects its own promotion.
        if (
            movedPiece &&
            movedPiece.type === "PAWN" &&
            Math.floor(move.to / 8) === 7
        ) {
            const choice = evaluatePromotionChoice(
                board,
                move.to,
                "b"
            );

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
    gameMode = mode;
    aiDifficulty = difficulty || DIFFICULTIES[0];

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
}

/* -------------------- BUTTON EVENTS -------------------- */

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

    const existing = difficultyScreen.querySelectorAll(
        "[data-difficulty]"
    );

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

/* -------------------- INITIALISE -------------------- */

setupDifficultyButtons();
showScreen(homeScreen);

/* =========================================================
   CHESS2 — BOARD TABS AND RESIGNATION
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
    boardTab.addEventListener("click", () => {
        setGameTab("board");
    });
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
        if (gameOver) return;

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

        const winner = opponent(currentTurn);

        endGame(
            winner,
            `${currentTurn === "w" ? "White" : "Black"} resigned.`
        );
    });
}

// Start every new game on the Board tab.
const originalStartGame = startGame;

startGame = function(mode, difficulty = null) {
    originalStartGame(mode, difficulty);
    setGameTab("board");

    if (resignModal) {
        resignModal.classList.add("hidden");
        resignModal.style.display = "none";
    }
};

// Keep the board tab selected when returning to the menu.
if (leaveGameButton) {
    leaveGameButton.addEventListener("click", () => {
        setGameTab("board");
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
        setGameTab("board");
    });
}

setGameTab("board");

/* =========================================================
   CHESS2 — DAILY AND INFINITE CHECKMATE PUZZLES
   Uses the existing custom-piece movement and check system.
   ========================================================= */

const puzzlePieceTypes = [
    "QUEEN",
    "DRAGON",
    "SNIPER",
    "TANK",
    "CHAIN",
    "ROOK",
    "BISHOP",
    "KNIGHT"
];

let puzzleState = null;
let puzzleBasePosition = null;
let puzzleMode = "daily";

const puzzleMenuScreen = document.createElement("section");
puzzleMenuScreen.className = "screen";
puzzleMenuScreen.style.cssText =
    "display:none;flex-direction:column;align-items:center;" +
    "justify-content:center;gap:16px;padding:20px;width:100%;";

puzzleMenuScreen.innerHTML = `
    <h1>Chess2 Puzzles</h1>
    <p>Find checkmate using your custom chess pieces.</p>
    <button id="dailyPuzzleButton">Daily Puzzle</button>
    <button id="infinitePuzzleButton">Infinite Puzzles</button>
    <button id="puzzleMenuBack">Back to Home</button>
`;

const puzzleGameScreen = document.createElement("section");
puzzleGameScreen.className = "screen";
puzzleGameScreen.style.cssText =
    "display:none;flex-direction:column;align-items:center;" +
    "gap:10px;padding:10px;width:100%;";

puzzleGameScreen.innerHTML = `
    <h2 id="puzzleHeading">Checkmate Puzzle</h2>
    <p id="puzzleStatus">Find checkmate in one turn.</p>
    <div id="puzzleBoard" class="board"></div>
    <div id="puzzleControls" style="
        display:flex;gap:8px;flex-wrap:wrap;justify-content:center;
    "></div>
    <button id="puzzleBackButton">Back to Puzzles</button>
`;

document.body.appendChild(puzzleMenuScreen);
document.body.appendChild(puzzleGameScreen);

// Add the Puzzles button to the existing home screen.
const puzzlesHomeButton = document.createElement("button");
puzzlesHomeButton.textContent = "Puzzles";
puzzlesHomeButton.id = "puzzlesHomeButton";

if (homeScreen) {
    homeScreen.appendChild(puzzlesHomeButton);
}

// Extend the existing screen navigation.
const originalPuzzleShowScreen = showScreen;

showScreen = function(screen) {
    puzzleMenuScreen.style.display = "none";
    puzzleGameScreen.style.display = "none";

    originalPuzzleShowScreen(screen);
};

function showPuzzleScreen(screen) {
    showScreen(screen);
}

// Daily puzzles use the same seed throughout the day.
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

function randomPuzzlePosition(random) {
    const position = Array(64).fill(null);

    const used = new Set();

    function randomSquare() {
        let square;

        do {
            square = Math.floor(random() * 64);
        } while (used.has(square));

        used.add(square);
        return square;
    }

    const whiteKing = randomSquare();
    const blackKing = randomSquare();

    position[whiteKing] = makePiece("KING", "w");
    position[blackKing] = makePiece("KING", "b");

    // Keep the Kings separated.
    const wr = Math.floor(whiteKing / 8);
    const wc = whiteKing % 8;
    const br = Math.floor(blackKing / 8);
    const bc = blackKing % 8;

    if (Math.abs(wr - br) <= 1 &&
        Math.abs(wc - bc) <= 1) {
        return null;
    }

    // Add between two and four White pieces.
    const whiteCount = 2 + Math.floor(random() * 3);

    for (let i = 0; i < whiteCount; i++) {
        const square = randomSquare();

        const type = puzzlePieceTypes[
            Math.floor(random() * puzzlePieceTypes.length)
        ];

        position[square] = makePiece(type, "w");
    }

    // Sometimes add an extra Black defender.
    if (random() > 0.45) {
        const square = randomSquare();

        const type = puzzlePieceTypes[
            Math.floor(random() * puzzlePieceTypes.length)
        ];

        position[square] = makePiece(type, "b");
    }

    // Avoid positions where either King starts in check.
    if (isInCheck(position, "w") || isInCheck(position, "b")) {
        return null;
    }

    return position;
}

function isPuzzleCheckmate(position, color) {
    return (
        isInCheck(position, color) &&
        getLegalMoves(position, color).length === 0 &&
        getLegalSmashes(position, color).length === 0
    );
}

function generateMatePuzzle(seed) {
    const random = makePuzzleRandom(seed);

    // Search for a real legal mate-in-one position.
    for (let attempt = 0; attempt < 1800; attempt++) {
        const position = randomPuzzlePosition(random);

        if (!position) continue;

        const moves = getLegalMoves(position, "w");

        for (const move of moves) {
            // Avoid simply capturing the King.
            if (position[move.to]?.type === "KING") continue;

            const movingPiece = position[move.from];
            const captured = position[move.to];

            let next = applyMove(position, move, true);

            // A Chain Knight must complete any available chain.
            if (movingPiece.type === "CHAIN" && captured) {
                const followUps = getLegalMoves(
                    next,
                    "w",
                    move.to
                ).filter(item => next[item.to]);

                if (followUps.length > 0) continue;
            }

            if (isPuzzleCheckmate(next, "b")) {
                return {
                    board: position,
                    solution: {
                        type: "move",
                        move
                    }
                };
            }
        }

        // Also check whether Tank SMASH can deliver mate.
        for (const action of getLegalSmashes(position, "w")) {
            let next = applySmash(position, action.index);
            decrementCooldowns(next, "w");

            if (isPuzzleCheckmate(next, "b")) {
                return {
                    board: position,
                    solution: {
                        type: "smash",
                        index: action.index
                    }
                };
            }
        }
    }

    // Guaranteed fallback puzzle using the Modified Queen.
    const fallback = Array(64).fill(null);

    fallback[0] = makePiece("KING", "b");
    fallback[18] = makePiece("KING", "w");
    fallback[17] = makePiece("QUEEN", "w");

    return {
        board: fallback,
        solution: {
            type: "move",
            move: { from: 17, to: 9 }
        }
    };
}

function startPuzzle(mode) {
    puzzleMode = mode;

    const seed = mode === "daily"
        ? puzzleSeedFromDate()
        : Math.floor(Math.random() * 4294967295);

    const generated = generateMatePuzzle(seed);

    puzzleBasePosition = cloneBoard(generated.board);

    puzzleState = {
        board: cloneBoard(generated.board),
        selected: null,
        moves: [],
        chainAt: null,
        solved: false,
        mistakes: 0,
        solution: generated.solution
    };

    const heading = document.getElementById("puzzleHeading");

    heading.textContent = mode === "daily"
        ? "Daily Puzzle"
        : "Infinite Puzzle";

    document.getElementById("puzzleStatus").textContent =
        "Find checkmate in one turn!";

    showPuzzleScreen(puzzleGameScreen);
    renderPuzzleBoard();
}

function puzzleSquareName(index) {
    return squareName(
        Math.floor(index / 8),
        index % 8
    );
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
        square.className =
            "square " +
            ((row + col) % 2 === 0 ? "light" : "dark");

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

            symbol.textContent =
                piece.type === "DRAGON"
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

        square.addEventListener("click", () => {
            handlePuzzleSquare(i);
        });

        element.appendChild(square);
    }

    // Show Tank Smash when a usable Tank is selected.
    if (p.selected !== null) {
        const selectedPiece = p.board[p.selected];

        if (selectedPiece?.type === "TANK") {
            const smash = getLegalSmashes(p.board, "w")
                .find(action => action.index === p.selected);

            const button = document.createElement("button");

            button.textContent = "SMASH";
            button.disabled = !smash || p.solved;

            button.addEventListener("click", () => {
                if (!smash || p.solved) return;

                p.board = applySmash(p.board, p.selected);
                finishPuzzleMove();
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

function handlePuzzleSquare(index) {
    const p = puzzleState;

    if (!p || p.solved) return;

    const piece = p.board[index];

    if (p.chainAt !== null) {
        if (index === p.chainAt) return;

        const move = p.moves.find(item => item.to === index);

        if (move) {
            playPuzzleMove(move);
        }

        return;
    }

    if (piece && piece.color === "w") {
        p.selected = index;

        p.moves = getLegalMoves(
            p.board,
            "w",
            index
        );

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

    const movingPiece = p.board[move.from];
    const captured = p.board[move.to];

    if (!movingPiece) return;

    p.board = applyMove(p.board, move, false);

    p.selected = null;
    p.moves = [];

    // Chain Knight continuation.
    if (movingPiece.type === "CHAIN" && captured) {
        const followUps = getLegalMoves(
            p.board,
            "w",
            move.to
        ).filter(item => p.board[item.to]);

        if (followUps.length > 0) {
            p.chainAt = move.to;
            p.selected = move.to;
            p.moves = followUps;

            renderPuzzleBoard();
            return;
        }
    }

    finishPuzzleMove();
}

function finishPuzzleMove() {
    const p = puzzleState;

    if (!p || p.solved) return;

    decrementCooldowns(p.board, "w");

    p.chainAt = null;
    p.selected = null;
    p.moves = [];

    renderPuzzleBoard();

    if (isPuzzleCheckmate(p.board, "b")) {
        p.solved = true;

        document.getElementById("puzzleStatus").textContent =
            "CHECKMATE! Puzzle solved!";

        const controls = document.getElementById("puzzleControls");

        const next = document.createElement("button");

        next.textContent =
            puzzleMode === "daily"
                ? "Replay Puzzle"
                : "Next Puzzle";

        next.addEventListener("click", () => {
            startPuzzle(puzzleMode);
        });

        controls.appendChild(next);

        return;
    }

    // A wrong attempt resets the position.
    p.mistakes++;

    p.board = cloneBoard(puzzleBasePosition);
    p.selected = null;
    p.moves = [];
    p.chainAt = null;

    document.getElementById("puzzleStatus").textContent =
        "Not checkmate! Try another move.";

    renderPuzzleBoard();
}

// Home and puzzle navigation.
puzzlesHomeButton.addEventListener("click", () => {
    showPuzzleScreen(puzzleMenuScreen);
});

document.getElementById("dailyPuzzleButton")
    .addEventListener("click", () => {
        startPuzzle("daily");
    });

document.getElementById("infinitePuzzleButton")
    .addEventListener("click", () => {
        startPuzzle("infinite");
    });

document.getElementById("puzzleMenuBack")
    .addEventListener("click", () => {
        showScreen(homeScreen);
    });

document.getElementById("puzzleBackButton")
    .addEventListener("click", () => {
        showPuzzleScreen(puzzleMenuScreen);
    });

/* =========================================================
   END OF PUZZLE SYSTEM
   ========================================================= */

