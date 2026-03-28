export interface Position {
    row: number;
    col: number;
}

export type GoPlayer = 'black' | 'white';

export interface GoState {
    board: (GoPlayer | null)[][];
    boardSize: number;
    currentPlayer: GoPlayer;
    captures: { black: number; white: number };
    previousBoardKey: string | null;
    lastMove: Position | null;
    consecutivePasses: number;
    gameOver: boolean;
    winner: GoPlayer | null;
    territory: { black: number; white: number } | null;
    lastMoveWasPass: boolean;
}

export function createInitialState(size: number = 19): GoState {
    return {
        board: Array.from({ length: size }, () => Array(size).fill(null)),
        boardSize: size,
        currentPlayer: 'black',
        captures: { black: 0, white: 0 },
        previousBoardKey: null,
        lastMove: null,
        consecutivePasses: 0,
        gameOver: false,
        winner: null,
        territory: null,
        lastMoveWasPass: false,
    };
}

function boardToKey(board: (GoPlayer | null)[][]): string {
    return board.map(row => row.map(c => c === 'black' ? 'B' : c === 'white' ? 'W' : '.').join('')).join('');
}

function cloneBoard(board: (GoPlayer | null)[][]): (GoPlayer | null)[][] {
    return board.map(row => [...row]);
}

function getGroup(board: (GoPlayer | null)[][], pos: Position, size: number): { stones: Position[]; liberties: number } {
    const color = board[pos.row][pos.col];
    if (!color) return { stones: [], liberties: 0 };

    const visited = new Set<string>();
    const stones: Position[] = [];
    const libertySet = new Set<string>();
    const queue: Position[] = [pos];
    visited.add(`${pos.row},${pos.col}`);

    while (queue.length > 0) {
        const current = queue.shift()!;
        stones.push(current);

        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = current.row + dr, nc = current.col + dc;
            const key = `${nr},${nc}`;
            if (nr < 0 || nr >= size || nc < 0 || nc >= size || visited.has(key)) continue;

            if (board[nr][nc] === null) {
                libertySet.add(key);
            } else if (board[nr][nc] === color) {
                visited.add(key);
                queue.push({ row: nr, col: nc });
            }
        }
    }

    return { stones, liberties: libertySet.size };
}

function removeGroup(board: (GoPlayer | null)[][], stones: Position[]): void {
    for (const s of stones) board[s.row][s.col] = null;
}

export function makeMove(state: GoState, pos: Position): GoState | null {
    if (state.gameOver) return null;
    const { boardSize, board, currentPlayer } = state;
    if (pos.row < 0 || pos.row >= boardSize || pos.col < 0 || pos.col >= boardSize) return null;
    if (board[pos.row][pos.col] !== null) return null;

    const newBoard = cloneBoard(board);
    newBoard[pos.row][pos.col] = currentPlayer;
    const enemy = currentPlayer === 'black' ? 'white' : 'black';

    let totalCaptured = 0;
    const checkedGroups = new Set<string>();
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = pos.row + dr, nc = pos.col + dc;
        if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue;
        if (newBoard[nr][nc] !== enemy) continue;
        const key = `${nr},${nc}`;
        if (checkedGroups.has(key)) continue;

        const group = getGroup(newBoard, { row: nr, col: nc }, boardSize);
        for (const s of group.stones) checkedGroups.add(`${s.row},${s.col}`);
        if (group.liberties === 0) {
            totalCaptured += group.stones.length;
            removeGroup(newBoard, group.stones);
        }
    }

    // Check suicide
    const ownGroup = getGroup(newBoard, pos, boardSize);
    if (ownGroup.liberties === 0) return null; // suicide not allowed

    // Check ko
    const newBoardKey = boardToKey(newBoard);
    if (state.previousBoardKey && newBoardKey === state.previousBoardKey) return null;

    const newCaptures = { ...state.captures };
    if (currentPlayer === 'black') newCaptures.black += totalCaptured;
    else newCaptures.white += totalCaptured;

    return {
        board: newBoard,
        boardSize,
        currentPlayer: enemy,
        captures: newCaptures,
        previousBoardKey: boardToKey(board),
        lastMove: pos,
        consecutivePasses: 0,
        gameOver: false,
        winner: null,
        territory: null,
        lastMoveWasPass: false,
    };
}

export function pass(state: GoState): GoState {
    if (state.gameOver) return state;
    const newPasses = state.consecutivePasses + 1;
    const enemy: GoPlayer = state.currentPlayer === 'black' ? 'white' : 'black';

    if (newPasses >= 2) {
        const territory = calculateTerritory(state.board, state.boardSize);
        const blackScore = territory.black + state.captures.black;
        const whiteScore = territory.white + state.captures.white + 6.5; // komi
        return {
            ...state,
            currentPlayer: enemy,
            consecutivePasses: newPasses,
            gameOver: true,
            winner: blackScore > whiteScore ? 'black' : 'white',
            territory,
            lastMoveWasPass: true,
            lastMove: null,
        };
    }

    return {
        ...state,
        currentPlayer: enemy,
        consecutivePasses: newPasses,
        lastMoveWasPass: true,
        lastMove: null,
    };
}

export function calculateTerritory(board: (GoPlayer | null)[][], size: number): { black: number; white: number } {
    const visited: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    let blackTerritory = 0;
    let whiteTerritory = 0;

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (board[r][c] !== null || visited[r][c]) continue;

            const region: Position[] = [];
            const borderColors = new Set<GoPlayer>();
            const queue: Position[] = [{ row: r, col: c }];
            visited[r][c] = true;

            while (queue.length > 0) {
                const pos = queue.shift()!;
                region.push(pos);

                for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                    const nr = pos.row + dr, nc = pos.col + dc;
                    if (nr < 0 || nr >= size || nc < 0 || nc >= size || visited[nr][nc]) continue;
                    if (board[nr][nc] !== null) {
                        borderColors.add(board[nr][nc]!);
                        visited[nr][nc] = true;
                    } else {
                        visited[nr][nc] = true;
                        queue.push({ row: nr, col: nc });
                    }
                }
            }

            if (borderColors.size === 1) {
                const color = [...borderColors][0];
                if (color === 'black') blackTerritory += region.length;
                else whiteTerritory += region.length;
            }
        }
    }

    // Count stones on board
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (board[r][c] === 'black') blackTerritory++;
            else if (board[r][c] === 'white') whiteTerritory++;
        }
    }

    return { black: blackTerritory, white: whiteTerritory };
}

export function getStarPoints(size: number): Position[] {
    if (size === 19) {
        const pts = [3, 9, 15];
        return pts.flatMap(r => pts.map(c => ({ row: r, col: c })));
    }
    if (size === 13) {
        const pts = [3, 6, 9];
        return pts.flatMap(r => pts.map(c => ({ row: r, col: c })));
    }
    if (size === 9) {
        return [
            { row: 2, col: 2 }, { row: 2, col: 6 },
            { row: 4, col: 4 },
            { row: 6, col: 2 }, { row: 6, col: 6 },
        ];
    }
    return [];
}

export function getMoveDescription(pos: Position | null, player: GoPlayer, isPass: boolean): string {
    if (isPass) return `${player === 'black' ? '●' : '○'} Pass`;
    if (!pos) return '';
    const letters = 'ABCDEFGHJKLMNOPQRST';
    return `${player === 'black' ? '●' : '○'} ${letters[pos.col]}${pos.row + 1}`;
}
