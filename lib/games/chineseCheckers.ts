export interface Position {
    row: number;
    col: number;
}

export type CheckersPlayer = 'red' | 'blue' | 'green' | 'yellow' | 'black' | 'white';

// Chinese Checkers on a star-shaped board using axial coordinates mapped to a grid
// We use a simplified 2-player version on a hexagonal star board
// The board is encoded as a 17x25 grid with valid hexagonal positions

export interface CheckersState {
    board: (CheckersPlayer | null)[][];
    currentPlayer: CheckersPlayer;
    players: CheckersPlayer[];
    lastMove: { from: Position; to: Position } | null;
    winner: CheckersPlayer | null;
    gameOver: boolean;
    selectedChain: Position[]; // for multi-hop
}

// Star board layout - using a triangular grid with 121 playable positions
// Board is 17 rows tall, variable columns
const STAR_BOARD: boolean[][] = [];
const BOARD_ROWS = 17;

// Generate which cells are valid on the star board
function generateStarBoard(): boolean[][] {
    const valid: boolean[][] = Array.from({ length: BOARD_ROWS }, () => Array(25).fill(false));
    // Top triangle (rows 0-3): pointing up, center col 12
    for (let r = 0; r <= 3; r++) {
        const count = r + 1;
        for (let i = 0; i < count; i++) {
            valid[r][12 - r + i * 2] = true;
        }
    }
    // Upper middle (rows 4-6)
    for (let r = 4; r <= 6; r++) {
        const offset = 12 - r;
        const count = r + 1;
        for (let i = 0; i < count; i++) {
            const c = offset + i * 2;
            if (c >= 0 && c < 25) valid[r][c] = true;
        }
    }
    // Row 7 center-top
    for (let i = 0; i < 8; i++) {
        valid[7][5 + i * 2] = true;
    }
    // Middle row 8 (widest)
    for (let i = 0; i < 9; i++) {
        valid[8][4 + i * 2] = true;
    }
    // Row 9 center-bottom
    for (let i = 0; i < 8; i++) {
        valid[9][5 + i * 2] = true;
    }
    // Lower middle (rows 10-12)
    for (let r = 10; r <= 12; r++) {
        const mirrorR = 16 - r;
        const count = mirrorR + 1;
        const offset = 12 - mirrorR;
        for (let i = 0; i < count; i++) {
            const c = offset + i * 2;
            if (c >= 0 && c < 25) valid[r][c] = true;
        }
    }
    // Bottom triangle (rows 13-16)
    for (let r = 13; r <= 16; r++) {
        const mirrorR = 16 - r;
        const count = mirrorR + 1;
        for (let i = 0; i < count; i++) {
            valid[r][12 - mirrorR + i * 2] = true;
        }
    }
    return valid;
}

const validBoard = generateStarBoard();

export function isValidCell(r: number, c: number): boolean {
    return r >= 0 && r < BOARD_ROWS && c >= 0 && c < 25 && validBoard[r][c];
}

export function createInitialState(): CheckersState {
    const board: (CheckersPlayer | null)[][] = Array.from({ length: BOARD_ROWS }, () => Array(25).fill(null));

    // Player 1 (red) at top triangle
    for (let r = 0; r <= 3; r++) {
        for (let c = 0; c < 25; c++) {
            if (validBoard[r][c]) board[r][c] = 'red';
        }
    }
    // Player 2 (blue) at bottom triangle
    for (let r = 13; r <= 16; r++) {
        for (let c = 0; c < 25; c++) {
            if (validBoard[r][c]) board[r][c] = 'blue';
        }
    }

    return {
        board,
        currentPlayer: 'red',
        players: ['red', 'blue'],
        lastMove: null,
        winner: null,
        gameOver: false,
        selectedChain: [],
    };
}

// Adjacent positions in hex grid
const HEX_DIRS: [number, number][] = [
    [-1, -1], [-1, 1],  // up-left, up-right
    [0, -2], [0, 2],    // left, right
    [1, -1], [1, 1],    // down-left, down-right
];

function getAdjacentMoves(board: (CheckersPlayer | null)[][], pos: Position): Position[] {
    const moves: Position[] = [];
    for (const [dr, dc] of HEX_DIRS) {
        const nr = pos.row + dr, nc = pos.col + dc;
        if (isValidCell(nr, nc) && !board[nr][nc]) {
            moves.push({ row: nr, col: nc });
        }
    }
    return moves;
}

function getJumpMoves(board: (CheckersPlayer | null)[][], pos: Position, visited: Set<string>): Position[] {
    const moves: Position[] = [];
    for (const [dr, dc] of HEX_DIRS) {
        const mr = pos.row + dr, mc = pos.col + dc;
        const nr = pos.row + 2 * dr, nc = pos.col + 2 * dc;
        if (isValidCell(nr, nc) && isValidCell(mr, mc) && board[mr][mc] && !board[nr][nc]) {
            const key = `${nr},${nc}`;
            if (!visited.has(key)) {
                visited.add(key);
                moves.push({ row: nr, col: nc });
                moves.push(...getJumpMoves(board, { row: nr, col: nc }, visited));
            }
        }
    }
    return moves;
}

export function getValidMoves(state: CheckersState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece !== state.currentPlayer) return [];

    if (state.selectedChain.length > 1) {
        // In multi-hop: only allow further jumps from current position
        const last = state.selectedChain[state.selectedChain.length - 1];
        if (last.row !== pos.row || last.col !== pos.col) return [];
        const visited = new Set(state.selectedChain.map(p => `${p.row},${p.col}`));
        return getJumpMoves(state.board, pos, visited);
    }

    const adjacent = getAdjacentMoves(state.board, pos);
    const visited = new Set([`${pos.row},${pos.col}`]);
    const jumps = getJumpMoves(state.board, pos, visited);
    return [...adjacent, ...jumps];
}

function isInTargetZone(player: CheckersPlayer, r: number, c: number): boolean {
    if (player === 'red') return r >= 13 && r <= 16 && validBoard[r][c];
    if (player === 'blue') return r >= 0 && r <= 3 && validBoard[r][c];
    return false;
}

function checkWin(board: (CheckersPlayer | null)[][], player: CheckersPlayer): boolean {
    let count = 0;
    for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < 25; c++) {
            if (isInTargetZone(player, r, c)) {
                if (board[r][c] !== player) return false;
                count++;
            }
        }
    }
    return count === 10;
}

export function makeMove(state: CheckersState, from: Position, to: Position): CheckersState | null {
    if (state.gameOver) return null;
    const piece = state.board[from.row][from.col];
    if (!piece || piece !== state.currentPlayer) return null;

    const newBoard = state.board.map(row => [...row]);
    newBoard[to.row][to.col] = piece;
    newBoard[from.row][from.col] = null;

    const enemy = state.currentPlayer === 'red' ? 'blue' : 'red';
    const winner = checkWin(newBoard, state.currentPlayer) ? state.currentPlayer : null;

    return {
        board: newBoard,
        currentPlayer: enemy,
        players: state.players,
        lastMove: { from, to },
        winner,
        gameOver: !!winner,
        selectedChain: [],
    };
}

export function getMoveDescription(from: Position, to: Position, player: CheckersPlayer): string {
    return `${player === 'red' ? '🔴' : '🔵'} (${from.row},${from.col})→(${to.row},${to.col})`;
}

export { validBoard, BOARD_ROWS };
