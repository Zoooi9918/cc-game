export interface Position {
    row: number;
    col: number;
}

export type XiangqiPieceType = 'general' | 'advisor' | 'elephant' | 'horse' | 'chariot' | 'cannon' | 'soldier';
export type XiangqiPlayer = 'red' | 'black';

export interface XiangqiPiece {
    type: XiangqiPieceType;
    color: XiangqiPlayer;
}

export interface XiangqiState {
    board: (XiangqiPiece | null)[][];
    currentPlayer: XiangqiPlayer;
    isCheck: boolean;
    isCheckmate: boolean;
    lastMove: { from: Position; to: Position } | null;
    winner: XiangqiPlayer | null;
    gameOver: boolean;
}

const PIECE_CHARS: Record<XiangqiPlayer, Record<XiangqiPieceType, string>> = {
    red: { general: '帥', advisor: '仕', elephant: '相', horse: '傌', chariot: '俥', cannon: '炮', soldier: '兵' },
    black: { general: '將', advisor: '士', elephant: '象', horse: '馬', chariot: '車', cannon: '砲', soldier: '卒' },
};

export function getPieceChar(piece: XiangqiPiece): string {
    return PIECE_CHARS[piece.color][piece.type];
}

const ROWS = 10;
const COLS = 9;

function inBounds(r: number, c: number): boolean {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function inPalace(r: number, c: number, color: XiangqiPlayer): boolean {
    const minRow = color === 'black' ? 0 : 7;
    const maxRow = color === 'black' ? 2 : 9;
    return r >= minRow && r <= maxRow && c >= 3 && c <= 5;
}

function isAcrossRiver(r: number, color: XiangqiPlayer): boolean {
    return color === 'red' ? r <= 4 : r >= 5;
}

export function createInitialState(): XiangqiState {
    const board: (XiangqiPiece | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    const setup = (r: number, color: XiangqiPlayer) => {
        const types: XiangqiPieceType[] = ['chariot', 'horse', 'elephant', 'advisor', 'general', 'advisor', 'elephant', 'horse', 'chariot'];
        types.forEach((type, c) => { board[r][c] = { type, color }; });
    };

    setup(0, 'black');
    setup(9, 'red');

    board[2][1] = { type: 'cannon', color: 'black' };
    board[2][7] = { type: 'cannon', color: 'black' };
    board[7][1] = { type: 'cannon', color: 'red' };
    board[7][7] = { type: 'cannon', color: 'red' };

    for (let c = 0; c <= 8; c += 2) {
        board[3][c] = { type: 'soldier', color: 'black' };
        board[6][c] = { type: 'soldier', color: 'red' };
    }

    return {
        board,
        currentPlayer: 'red',
        isCheck: false,
        isCheckmate: false,
        lastMove: null,
        winner: null,
        gameOver: false,
    };
}

function cloneBoard(board: (XiangqiPiece | null)[][]): (XiangqiPiece | null)[][] {
    return board.map(row => row.map(cell => cell ? { ...cell } : null));
}

function findGeneral(board: (XiangqiPiece | null)[][], color: XiangqiPlayer): Position | null {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const p = board[r][c];
            if (p && p.type === 'general' && p.color === color) return { row: r, col: c };
        }
    }
    return null;
}

function generalsAreFacing(board: (XiangqiPiece | null)[][]): boolean {
    const redGen = findGeneral(board, 'red');
    const blackGen = findGeneral(board, 'black');
    if (!redGen || !blackGen || redGen.col !== blackGen.col) return false;
    const minR = Math.min(redGen.row, blackGen.row);
    const maxR = Math.max(redGen.row, blackGen.row);
    for (let r = minR + 1; r < maxR; r++) {
        if (board[r][redGen.col]) return false;
    }
    return true;
}

function getPseudoLegalMoves(board: (XiangqiPiece | null)[][], pos: Position): Position[] {
    const piece = board[pos.row][pos.col];
    if (!piece) return [];
    const moves: Position[] = [];
    const { row, col } = pos;
    const color = piece.color;

    switch (piece.type) {
        case 'general': {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const nr = row + dr, nc = col + dc;
                if (inBounds(nr, nc) && inPalace(nr, nc, color) && board[nr][nc]?.color !== color) {
                    moves.push({ row: nr, col: nc });
                }
            }
            break;
        }
        case 'advisor': {
            for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                const nr = row + dr, nc = col + dc;
                if (inBounds(nr, nc) && inPalace(nr, nc, color) && board[nr][nc]?.color !== color) {
                    moves.push({ row: nr, col: nc });
                }
            }
            break;
        }
        case 'elephant': {
            for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
                const nr = row + dr, nc = col + dc;
                const mr = row + dr / 2, mc = col + dc / 2;
                if (inBounds(nr, nc) && !isAcrossRiver(nr, color) && !board[mr][mc] && board[nr][nc]?.color !== color) {
                    moves.push({ row: nr, col: nc });
                }
            }
            break;
        }
        case 'horse': {
            const legs: [number, number, number, number][] = [
                [-1, 0, -2, -1], [-1, 0, -2, 1],
                [1, 0, 2, -1], [1, 0, 2, 1],
                [0, -1, -1, -2], [0, -1, 1, -2],
                [0, 1, -1, 2], [0, 1, 1, 2],
            ];
            for (const [lr, lc, dr, dc] of legs) {
                const legR = row + lr, legC = col + lc;
                const nr = row + dr, nc = col + dc;
                if (inBounds(nr, nc) && inBounds(legR, legC) && !board[legR][legC] && board[nr][nc]?.color !== color) {
                    moves.push({ row: nr, col: nc });
                }
            }
            break;
        }
        case 'chariot': {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                let nr = row + dr, nc = col + dc;
                while (inBounds(nr, nc)) {
                    if (board[nr][nc]) {
                        if (board[nr][nc]!.color !== color) moves.push({ row: nr, col: nc });
                        break;
                    }
                    moves.push({ row: nr, col: nc });
                    nr += dr; nc += dc;
                }
            }
            break;
        }
        case 'cannon': {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                let nr = row + dr, nc = col + dc;
                let jumped = false;
                while (inBounds(nr, nc)) {
                    if (board[nr][nc]) {
                        if (!jumped) {
                            jumped = true;
                        } else {
                            if (board[nr][nc]!.color !== color) moves.push({ row: nr, col: nc });
                            break;
                        }
                    } else {
                        if (!jumped) moves.push({ row: nr, col: nc });
                    }
                    nr += dr; nc += dc;
                }
            }
            break;
        }
        case 'soldier': {
            const dir = color === 'red' ? -1 : 1;
            const nr = row + dir;
            if (inBounds(nr, col) && board[nr][col]?.color !== color) {
                moves.push({ row: nr, col });
            }
            if (isAcrossRiver(row, color)) {
                for (const dc of [-1, 1]) {
                    const nc = col + dc;
                    if (inBounds(row, nc) && board[row][nc]?.color !== color) {
                        moves.push({ row, col: nc });
                    }
                }
            }
            break;
        }
    }
    return moves;
}

function isInCheck(board: (XiangqiPiece | null)[][], color: XiangqiPlayer): boolean {
    const general = findGeneral(board, color);
    if (!general) return true;
    const enemy = color === 'red' ? 'black' : 'red';

    if (generalsAreFacing(board)) return true;

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const p = board[r][c];
            if (p && p.color === enemy) {
                const moves = getPseudoLegalMoves(board, { row: r, col: c });
                if (moves.some(m => m.row === general.row && m.col === general.col)) return true;
            }
        }
    }
    return false;
}

export function getValidMoves(state: XiangqiState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece.color !== state.currentPlayer) return [];

    const pseudoMoves = getPseudoLegalMoves(state.board, pos);
    const validMoves: Position[] = [];

    for (const move of pseudoMoves) {
        const newBoard = cloneBoard(state.board);
        newBoard[move.row][move.col] = piece;
        newBoard[pos.row][pos.col] = null;
        if (!isInCheck(newBoard, piece.color)) {
            validMoves.push(move);
        }
    }
    return validMoves;
}

export function makeMove(state: XiangqiState, from: Position, to: Position): XiangqiState | null {
    if (state.gameOver) return null;
    const piece = state.board[from.row][from.col];
    if (!piece || piece.color !== state.currentPlayer) return null;

    const validMoves = getValidMoves(state, from);
    if (!validMoves.some(m => m.row === to.row && m.col === to.col)) return null;

    const newBoard = cloneBoard(state.board);
    newBoard[to.row][to.col] = piece;
    newBoard[from.row][from.col] = null;

    const enemy = piece.color === 'red' ? 'black' : 'red';
    const enemyInCheck = isInCheck(newBoard, enemy);

    let enemyHasLegalMoves = false;
    outer:
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const p = newBoard[r][c];
            if (p && p.color === enemy) {
                const tempState: XiangqiState = { ...state, board: newBoard, currentPlayer: enemy };
                if (getValidMoves(tempState, { row: r, col: c }).length > 0) {
                    enemyHasLegalMoves = true;
                    break outer;
                }
            }
        }
    }

    const isCheckmate = enemyInCheck && !enemyHasLegalMoves;

    return {
        board: newBoard,
        currentPlayer: enemy,
        isCheck: enemyInCheck,
        isCheckmate,
        lastMove: { from, to },
        winner: isCheckmate ? piece.color : null,
        gameOver: isCheckmate,
    };
}

export function getMoveDescription(state: XiangqiState, from: Position, to: Position): string {
    const piece = state.board[from.row][from.col];
    if (!piece) return '';
    return `${getPieceChar(piece)} (${from.col},${from.row})→(${to.col},${to.row})`;
}
