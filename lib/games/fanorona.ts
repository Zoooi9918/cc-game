// Fanorona (迂棋)
export interface Position {
    row: number;
    col: number;
}

export type FanoronaPlayer = 'white' | 'black';
export type CaptureType = 'approach' | 'withdrawal';

export interface FanoronaState {
    board: (FanoronaPlayer | null)[][];
    currentPlayer: FanoronaPlayer;
    lastMove: { from: Position; to: Position } | null;
    winner: FanoronaPlayer | null;
    gameOver: boolean;
    // Multi-capture state
    chainPiece: Position | null; // piece currently in a chain capture
    chainDirection: [number, number] | null; // last capture direction (can't reverse)
    visitedInChain: string[]; // positions visited during chain
    mustCapture: boolean;
}

const ROWS = 5;
const COLS = 9;

// Diagonal connections: only cells where (row+col) is even have full 8-connectivity
// Others have only 4-connectivity (orthogonal)
function hasDiagonal(r: number, c: number): boolean {
    return (r + c) % 2 === 0;
}

function inBounds(r: number, c: number): boolean {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function getDirections(r: number, c: number): [number, number][] {
    const dirs: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    if (hasDiagonal(r, c)) {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    return dirs;
}

export function createInitialState(): FanoronaState {
    const board: (FanoronaPlayer | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Top 2 rows: black
    for (let r = 0; r < 2; r++)
        for (let c = 0; c < COLS; c++) board[r][c] = 'black';

    // Bottom 2 rows: white
    for (let r = 3; r < 5; r++)
        for (let c = 0; c < COLS; c++) board[r][c] = 'white';

    // Middle row: alternating, center empty
    const midRow: (FanoronaPlayer | null)[] = ['black', 'white', 'black', 'white', null, 'black', 'white', 'black', 'white'];
    board[2] = midRow;

    return {
        board,
        currentPlayer: 'white',
        lastMove: null,
        winner: null,
        gameOver: false,
        chainPiece: null,
        chainDirection: null,
        visitedInChain: [],
        mustCapture: false,
    };
}

function cloneBoard(board: (FanoronaPlayer | null)[][]): (FanoronaPlayer | null)[][] {
    return board.map(row => [...row]);
}

// Check if a move in direction [dr,dc] from [fr,fc] to [tr,tc] would capture by approach
function getApproachCaptures(board: (FanoronaPlayer | null)[][], to: Position, dr: number, dc: number, enemy: FanoronaPlayer): Position[] {
    const captures: Position[] = [];
    let r = to.row + dr, c = to.col + dc;
    while (inBounds(r, c) && board[r][c] === enemy) {
        captures.push({ row: r, col: c });
        r += dr; c += dc;
    }
    return captures;
}

// Check if a move in direction [dr,dc] from [fr,fc] captures by withdrawal
function getWithdrawalCaptures(board: (FanoronaPlayer | null)[][], from: Position, dr: number, dc: number, enemy: FanoronaPlayer): Position[] {
    const captures: Position[] = [];
    let r = from.row - dr, c = from.col - dc;
    while (inBounds(r, c) && board[r][c] === enemy) {
        captures.push({ row: r, col: c });
        r -= dr; c -= dc;
    }
    return captures;
}

export interface FanoronaMove {
    from: Position;
    to: Position;
    captureType: CaptureType | null;
    captures: Position[];
    direction: [number, number];
}

export function getCaptureMoves(state: FanoronaState, pos: Position): FanoronaMove[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece !== state.currentPlayer) return [];
    const enemy = piece === 'white' ? 'black' : 'white';
    const moves: FanoronaMove[] = [];
    const dirs = getDirections(pos.row, pos.col);

    for (const [dr, dc] of dirs) {
        // In chain: can't reverse direction
        if (state.chainDirection && dr === -state.chainDirection[0] && dc === -state.chainDirection[1]) continue;
        // In chain: can't revisit positions
        const nr = pos.row + dr, nc = pos.col + dc;
        if (!inBounds(nr, nc) || state.board[nr][nc] !== null) continue;
        if (state.visitedInChain.includes(`${nr},${nc}`)) continue;

        const approach = getApproachCaptures(state.board, { row: nr, col: nc }, dr, dc, enemy);
        const withdrawal = getWithdrawalCaptures(state.board, pos, dr, dc, enemy);

        if (approach.length > 0) {
            moves.push({ from: pos, to: { row: nr, col: nc }, captureType: 'approach', captures: approach, direction: [dr, dc] });
        }
        if (withdrawal.length > 0) {
            moves.push({ from: pos, to: { row: nr, col: nc }, captureType: 'withdrawal', captures: withdrawal, direction: [dr, dc] });
        }
    }
    return moves;
}

export function getNonCaptureMoves(state: FanoronaState, pos: Position): FanoronaMove[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece !== state.currentPlayer) return [];
    const moves: FanoronaMove[] = [];
    const dirs = getDirections(pos.row, pos.col);

    for (const [dr, dc] of dirs) {
        const nr = pos.row + dr, nc = pos.col + dc;
        if (inBounds(nr, nc) && state.board[nr][nc] === null) {
            moves.push({ from: pos, to: { row: nr, col: nc }, captureType: null, captures: [], direction: [dr, dc] });
        }
    }
    return moves;
}

export function getAllValidMoves(state: FanoronaState, pos: Position): FanoronaMove[] {
    if (state.chainPiece) {
        if (pos.row !== state.chainPiece.row || pos.col !== state.chainPiece.col) return [];
        return getCaptureMoves(state, pos);
    }

    // Check if any capture is available on the board
    let anyCapture = false;
    for (let r = 0; r < ROWS && !anyCapture; r++)
        for (let c = 0; c < COLS && !anyCapture; c++)
            if (state.board[r][c] === state.currentPlayer && getCaptureMoves(state, { row: r, col: c }).length > 0)
                anyCapture = true;

    if (anyCapture) return getCaptureMoves(state, pos);
    return getNonCaptureMoves(state, pos);
}

export function makeMove(state: FanoronaState, move: FanoronaMove): FanoronaState | null {
    if (state.gameOver) return null;
    const newBoard = cloneBoard(state.board);
    const player = state.currentPlayer;
    const enemy = player === 'white' ? 'black' : 'white';

    newBoard[move.to.row][move.to.col] = player;
    newBoard[move.from.row][move.from.col] = null;

    for (const cap of move.captures) newBoard[cap.row][cap.col] = null;

    // Check if chain capture can continue
    const newVisited = [...state.visitedInChain, `${move.from.row},${move.from.col}`];
    const tempState: FanoronaState = {
        ...state,
        board: newBoard,
        chainPiece: move.to,
        chainDirection: move.direction,
        visitedInChain: newVisited,
    };

    const canContinue = move.captures.length > 0 && getCaptureMoves(tempState, move.to).length > 0;

    // Check win
    let enemyCount = 0;
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
            if (newBoard[r][c] === enemy) enemyCount++;

    if (enemyCount === 0) {
        return {
            board: newBoard,
            currentPlayer: enemy,
            lastMove: { from: move.from, to: move.to },
            winner: player,
            gameOver: true,
            chainPiece: null,
            chainDirection: null,
            visitedInChain: [],
            mustCapture: false,
        };
    }

    if (canContinue) {
        return {
            board: newBoard,
            currentPlayer: player, // same player continues
            lastMove: { from: move.from, to: move.to },
            winner: null,
            gameOver: false,
            chainPiece: move.to,
            chainDirection: move.direction,
            visitedInChain: newVisited,
            mustCapture: true,
        };
    }

    return {
        board: newBoard,
        currentPlayer: enemy,
        lastMove: { from: move.from, to: move.to },
        winner: null,
        gameOver: false,
        chainPiece: null,
        chainDirection: null,
        visitedInChain: [],
        mustCapture: false,
    };
}

export function endChainCapture(state: FanoronaState): FanoronaState {
    const enemy = state.currentPlayer === 'white' ? 'black' : 'white';
    return {
        ...state,
        currentPlayer: enemy,
        chainPiece: null,
        chainDirection: null,
        visitedInChain: [],
        mustCapture: false,
    };
}

export function getMoveDescription(move: FanoronaMove, player: FanoronaPlayer): string {
    const icon = player === 'white' ? '○' : '●';
    const cap = move.captureType ? ` ${move.captureType} ×${move.captures.length}` : '';
    return `${icon} (${move.from.col},${move.from.row})→(${move.to.col},${move.to.row})${cap}`;
}

export { ROWS, COLS, hasDiagonal };
