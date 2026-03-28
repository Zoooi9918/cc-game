export interface Position {
    row: number;
    col: number;
}

export type GomokuPlayer = 'black' | 'white';

export interface GomokuState {
    board: (GomokuPlayer | null)[][];
    size: number;
    currentPlayer: GomokuPlayer;
    winner: GomokuPlayer | null;
    winningCells: Position[] | null;
    lastMove: Position | null;
    gameOver: boolean;
    moveCount: number;
}

export function createInitialState(size: number = 15): GomokuState {
    return {
        board: Array.from({ length: size }, () => Array(size).fill(null)),
        size,
        currentPlayer: 'black',
        winner: null,
        winningCells: null,
        lastMove: null,
        gameOver: false,
        moveCount: 0,
    };
}

function checkDirection(
    board: (GomokuPlayer | null)[][],
    row: number,
    col: number,
    dr: number,
    dc: number,
    player: GomokuPlayer
): Position[] {
    const cells: Position[] = [{ row, col }];
    let r = row + dr, c = col + dc;
    while (r >= 0 && r < board.length && c >= 0 && c < board[0].length && board[r][c] === player) {
        cells.push({ row: r, col: c });
        r += dr;
        c += dc;
    }
    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < board.length && c >= 0 && c < board[0].length && board[r][c] === player) {
        cells.push({ row: r, col: c });
        r -= dr;
        c -= dc;
    }
    return cells;
}

function checkWin(board: (GomokuPlayer | null)[][], pos: Position): { winner: GomokuPlayer; cells: Position[] } | null {
    const player = board[pos.row][pos.col];
    if (!player) return null;
    const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (const [dr, dc] of directions) {
        const cells = checkDirection(board, pos.row, pos.col, dr, dc, player);
        if (cells.length >= 5) {
            return { winner: player, cells };
        }
    }
    return null;
}

export function makeMove(state: GomokuState, pos: Position): GomokuState | null {
    if (state.gameOver) return null;
    if (pos.row < 0 || pos.row >= state.size || pos.col < 0 || pos.col >= state.size) return null;
    if (state.board[pos.row][pos.col] !== null) return null;

    const newBoard = state.board.map(row => [...row]);
    newBoard[pos.row][pos.col] = state.currentPlayer;

    const winResult = checkWin(newBoard, pos);
    const newMoveCount = state.moveCount + 1;
    const isBoardFull = newMoveCount >= state.size * state.size;

    return {
        board: newBoard,
        size: state.size,
        currentPlayer: state.currentPlayer === 'black' ? 'white' : 'black',
        winner: winResult?.winner ?? null,
        winningCells: winResult?.cells ?? null,
        lastMove: pos,
        gameOver: !!winResult || isBoardFull,
        moveCount: newMoveCount,
    };
}

export function getMoveDescription(pos: Position, player: GomokuPlayer): string {
    const colLabel = String.fromCharCode(65 + pos.col);
    return `${player === 'black' ? '●' : '○'} ${colLabel}${pos.row + 1}`;
}
