// 军棋 (Junqi / Army Chess) - simplified 2-player revealed version
export interface Position {
    row: number;
    col: number;
}

export type JunqiPlayer = 'red' | 'blue';
export type JunqiRank = 'commander' | 'general' | 'major' | 'colonel' | 'captain' | 'lieutenant' | 'engineer' | 'bomb' | 'landmine' | 'flag';

export interface JunqiPiece {
    rank: JunqiRank;
    owner: JunqiPlayer;
}

export interface JunqiState {
    board: (JunqiPiece | null)[][];
    currentPlayer: JunqiPlayer;
    lastMove: { from: Position; to: Position } | null;
    winner: JunqiPlayer | null;
    gameOver: boolean;
    message: string;
}

const ROWS = 12;
const COLS = 5;

const RANK_POWER: Record<JunqiRank, number> = {
    commander: 9, general: 8, major: 7, colonel: 6, captain: 5,
    lieutenant: 4, engineer: 3, bomb: -1, landmine: -2, flag: 0,
};

const RANK_CHARS: Record<JunqiRank, string> = {
    commander: '司令', general: '军长', major: '师长', colonel: '旅长', captain: '团长',
    lieutenant: '营长', engineer: '工兵', bomb: '炸弹', landmine: '地雷', flag: '军旗',
};

export function getRankChar(rank: JunqiRank): string {
    return RANK_CHARS[rank];
}

// Railroad positions - pieces can slide along railroads
// Outer ring: row 1/10 (all cols), col 0/4 (rows 1-5, 6-10)
function isOnRailroad(r: number, c: number): boolean {
    if (r === 1 || r === 5 || r === 6 || r === 10) return true; // horizontal railroads
    if ((c === 0 || c === 4) && r >= 1 && r <= 10) return true; // vertical railroads
    if (c === 2 && r >= 1 && r <= 10) return true; // middle vertical railroad
    return false;
}

// Camp positions (safe zones - can't be attacked while inside)
function isCamp(r: number, c: number): boolean {
    const camps = [[2, 1], [2, 3], [3, 2], [4, 1], [4, 3], [7, 1], [7, 3], [8, 2], [9, 1], [9, 3]];
    return camps.some(([cr, cc]) => cr === r && cc === c);
}

// Headquarter positions (flag must be placed here)
function isHeadquarter(r: number, c: number): boolean {
    return (r === 0 && (c === 1 || c === 3)) || (r === 11 && (c === 1 || c === 3));
}

export function getCellType(r: number, c: number): string {
    if (isCamp(r, c)) return 'camp';
    if (isHeadquarter(r, c)) return 'hq';
    if (isOnRailroad(r, c)) return 'railroad';
    return 'normal';
}

export function createInitialState(): JunqiState {
    const board: (JunqiPiece | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Red side (bottom, rows 6-11)
    const redSetup: [number, number, JunqiRank][] = [
        [11, 1, 'flag'], [11, 3, 'landmine'],
        [10, 0, 'landmine'], [10, 2, 'bomb'], [10, 4, 'landmine'],
        [9, 1, 'colonel'], [9, 3, 'major'],
        [8, 0, 'captain'], [8, 2, 'commander'], [8, 4, 'captain'],
        [7, 1, 'general'], [7, 3, 'lieutenant'],
        [6, 0, 'engineer'], [6, 1, 'lieutenant'], [6, 2, 'bomb'], [6, 3, 'engineer'], [6, 4, 'colonel'],
    ];

    // Blue side (top, rows 0-5), mirrored
    const blueSetup: [number, number, JunqiRank][] = [
        [0, 1, 'flag'], [0, 3, 'landmine'],
        [1, 0, 'landmine'], [1, 2, 'bomb'], [1, 4, 'landmine'],
        [2, 1, 'colonel'], [2, 3, 'major'],
        [3, 0, 'captain'], [3, 2, 'commander'], [3, 4, 'captain'],
        [4, 1, 'general'], [4, 3, 'lieutenant'],
        [5, 0, 'engineer'], [5, 1, 'lieutenant'], [5, 2, 'bomb'], [5, 3, 'engineer'], [5, 4, 'colonel'],
    ];

    redSetup.forEach(([r, c, rank]) => { board[r][c] = { rank, owner: 'red' }; });
    blueSetup.forEach(([r, c, rank]) => { board[r][c] = { rank, owner: 'blue' }; });

    return {
        board,
        currentPlayer: 'red',
        lastMove: null,
        winner: null,
        gameOver: false,
        message: '',
    };
}

function getAdjacent(r: number, c: number): Position[] {
    const adj: Position[] = [];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) adj.push({ row: nr, col: nc });
    }
    // Diagonal movement in camps
    if (isCamp(r, c)) {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) adj.push({ row: nr, col: nc });
        }
    }
    // Pieces adjacent to camp can move diagonally into it
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && isCamp(nr, nc)) {
            if (!adj.some(a => a.row === nr && a.col === nc)) adj.push({ row: nr, col: nc });
        }
    }
    return adj;
}

function getRailroadReachable(board: (JunqiPiece | null)[][], from: Position, isEngineer: boolean): Position[] {
    if (!isOnRailroad(from.row, from.col)) return [];
    const reachable: Position[] = [];
    const visited = new Set<string>();
    visited.add(`${from.row},${from.col}`);

    if (isEngineer) {
        // Engineers can travel along any connected railroad path
        const queue: Position[] = [from];
        while (queue.length > 0) {
            const pos = queue.shift()!;
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const nr = pos.row + dr, nc = pos.col + dc;
                const key = `${nr},${nc}`;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && isOnRailroad(nr, nc) && !visited.has(key)) {
                    visited.add(key);
                    if (!board[nr][nc]) {
                        reachable.push({ row: nr, col: nc });
                        queue.push({ row: nr, col: nc });
                    } else {
                        reachable.push({ row: nr, col: nc }); // can move to occupied (for capture)
                    }
                }
            }
        }
    } else {
        // Non-engineers: straight lines only along railroad
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            let nr = from.row + dr, nc = from.col + dc;
            while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && isOnRailroad(nr, nc)) {
                if (board[nr][nc]) {
                    reachable.push({ row: nr, col: nc });
                    break;
                }
                reachable.push({ row: nr, col: nc });
                nr += dr; nc += dc;
            }
        }
    }
    return reachable;
}

export function getValidMoves(state: JunqiState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece.owner !== state.currentPlayer) return [];
    // Flags and landmines can't move
    if (piece.rank === 'flag' || piece.rank === 'landmine') return [];

    const moves = new Set<string>();
    const result: Position[] = [];

    // Adjacent moves
    const adj = getAdjacent(pos.row, pos.col);
    for (const m of adj) {
        const target = state.board[m.row][m.col];
        if (target && target.owner === piece.owner) continue;
        if (target && isCamp(m.row, m.col)) continue; // Can't attack pieces in camps
        moves.add(`${m.row},${m.col}`);
        result.push(m);
    }

    // Railroad moves
    const railMoves = getRailroadReachable(state.board, pos, piece.rank === 'engineer');
    for (const m of railMoves) {
        const key = `${m.row},${m.col}`;
        if (moves.has(key)) continue;
        const target = state.board[m.row][m.col];
        if (target && target.owner === piece.owner) continue;
        if (target && isCamp(m.row, m.col)) continue;
        moves.add(key);
        result.push(m);
    }

    return result;
}

function resolveCombat(attacker: JunqiPiece, defender: JunqiPiece): 'attacker' | 'defender' | 'both' {
    // Bomb kills anything and dies
    if (attacker.rank === 'bomb') return 'both';
    if (defender.rank === 'bomb') return 'both';

    // Landmines kill everything except engineers
    if (defender.rank === 'landmine') {
        return attacker.rank === 'engineer' ? 'attacker' : 'both';
    }

    // Flag is always captured
    if (defender.rank === 'flag') return 'attacker';

    const ap = RANK_POWER[attacker.rank];
    const dp = RANK_POWER[defender.rank];
    if (ap > dp) return 'attacker';
    if (ap < dp) return 'defender';
    return 'both';
}

export function makeMove(state: JunqiState, from: Position, to: Position): JunqiState | null {
    if (state.gameOver) return null;
    const piece = state.board[from.row][from.col];
    if (!piece || piece.owner !== state.currentPlayer) return null;

    const valid = getValidMoves(state, from);
    if (!valid.some(m => m.row === to.row && m.col === to.col)) return null;

    const newBoard = state.board.map(row => [...row]);
    const target = newBoard[to.row][to.col];
    const enemy = piece.owner === 'red' ? 'blue' : 'red';
    let message = '';
    let winner: JunqiPlayer | null = null;

    if (target) {
        const result = resolveCombat(piece, target);
        if (result === 'attacker') {
            newBoard[to.row][to.col] = piece;
            newBoard[from.row][from.col] = null;
            message = `${getRankChar(piece.rank)} defeats ${getRankChar(target.rank)}`;
            if (target.rank === 'flag') winner = piece.owner;
        } else if (result === 'defender') {
            newBoard[from.row][from.col] = null;
            message = `${getRankChar(target.rank)} defeats ${getRankChar(piece.rank)}`;
        } else {
            newBoard[from.row][from.col] = null;
            newBoard[to.row][to.col] = null;
            message = `${getRankChar(piece.rank)} and ${getRankChar(target.rank)} both destroyed`;
        }
    } else {
        newBoard[to.row][to.col] = piece;
        newBoard[from.row][from.col] = null;
    }

    return {
        board: newBoard,
        currentPlayer: enemy,
        lastMove: { from, to },
        winner,
        gameOver: !!winner,
        message,
    };
}

export function getMoveDescription(piece: JunqiPiece, to: Position, message: string): string {
    return `${piece.owner === 'red' ? '🔴' : '🔵'} ${getRankChar(piece.rank)}→(${to.col},${to.row}) ${message}`;
}
