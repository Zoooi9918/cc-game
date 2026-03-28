// 斗兽棋 (Jungle / Animal Chess)
export interface Position {
    row: number;
    col: number;
}

export type JunglePlayer = 'red' | 'blue';
export type AnimalType = 'elephant' | 'lion' | 'tiger' | 'leopard' | 'wolf' | 'dog' | 'cat' | 'rat';

export interface JunglePiece {
    animal: AnimalType;
    owner: JunglePlayer;
}

export interface JungleState {
    board: (JunglePiece | null)[][];
    currentPlayer: JunglePlayer;
    lastMove: { from: Position; to: Position } | null;
    winner: JunglePlayer | null;
    gameOver: boolean;
}

// Board is 9 rows x 7 columns
const ROWS = 9;
const COLS = 7;

// Rank: higher number beats lower. Rat(1) can beat Elephant(8). Elephant cannot beat Rat.
const RANK: Record<AnimalType, number> = {
    rat: 1, cat: 2, dog: 3, wolf: 4, leopard: 5, tiger: 6, lion: 7, elephant: 8,
};

export const ANIMAL_CHARS: Record<AnimalType, [string, string]> = {
    // [red, blue]
    elephant: ['象', '象'], lion: ['獅', '獅'], tiger: ['虎', '虎'], leopard: ['豹', '豹'],
    wolf: ['狼', '狼'], dog: ['狗', '狗'], cat: ['貓', '貓'], rat: ['鼠', '鼠'],
};

export const ANIMAL_EMOJI: Record<AnimalType, string> = {
    elephant: '🐘', lion: '🦁', tiger: '🐯', leopard: '🐆',
    wolf: '🐺', dog: '🐕', cat: '🐱', rat: '🐀',
};

export function getAnimalRank(animal: AnimalType): number {
    return RANK[animal];
}

// Water squares (river): rows 3-5, cols 1-2 and cols 4-5
function isWater(r: number, c: number): boolean {
    return (r >= 3 && r <= 5) && (c === 1 || c === 2 || c === 4 || c === 5);
}

// Traps
const TRAPS: Record<JunglePlayer, Position[]> = {
    red: [{ row: 8, col: 2 }, { row: 8, col: 4 }, { row: 7, col: 3 }],
    blue: [{ row: 0, col: 2 }, { row: 0, col: 4 }, { row: 1, col: 3 }],
};

function isTrap(r: number, c: number, player: JunglePlayer): boolean {
    return TRAPS[player].some(t => t.row === r && t.col === c);
}

// Dens
const DENS: Record<JunglePlayer, Position> = {
    red: { row: 8, col: 3 },
    blue: { row: 0, col: 3 },
};

function isDen(r: number, c: number, player: JunglePlayer): boolean {
    return DENS[player].row === r && DENS[player].col === c;
}

export function getCellType(r: number, c: number): 'water' | 'trap-red' | 'trap-blue' | 'den-red' | 'den-blue' | 'land' {
    if (isWater(r, c)) return 'water';
    if (isDen(r, c, 'red')) return 'den-red';
    if (isDen(r, c, 'blue')) return 'den-blue';
    if (isTrap(r, c, 'red')) return 'trap-red';
    if (isTrap(r, c, 'blue')) return 'trap-blue';
    return 'land';
}

export function createInitialState(): JungleState {
    const board: (JunglePiece | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Blue side (top)
    board[0][0] = { animal: 'lion', owner: 'blue' };
    board[0][6] = { animal: 'tiger', owner: 'blue' };
    board[1][1] = { animal: 'dog', owner: 'blue' };
    board[1][5] = { animal: 'cat', owner: 'blue' };
    board[2][0] = { animal: 'rat', owner: 'blue' };
    board[2][2] = { animal: 'leopard', owner: 'blue' };
    board[2][4] = { animal: 'wolf', owner: 'blue' };
    board[2][6] = { animal: 'elephant', owner: 'blue' };

    // Red side (bottom) - mirrored
    board[8][6] = { animal: 'lion', owner: 'red' };
    board[8][0] = { animal: 'tiger', owner: 'red' };
    board[7][5] = { animal: 'dog', owner: 'red' };
    board[7][1] = { animal: 'cat', owner: 'red' };
    board[6][6] = { animal: 'rat', owner: 'red' };
    board[6][4] = { animal: 'leopard', owner: 'red' };
    board[6][2] = { animal: 'wolf', owner: 'red' };
    board[6][0] = { animal: 'elephant', owner: 'red' };

    return {
        board,
        currentPlayer: 'red',
        lastMove: null,
        winner: null,
        gameOver: false,
    };
}

function canCapture(attacker: JunglePiece, defender: JunglePiece, attackerPos: Position, defenderPos: Position): boolean {
    // Can't capture own pieces
    if (attacker.owner === defender.owner) return false;

    // If defender is in attacker's owner's trap, any piece can capture
    if (isTrap(defenderPos.row, defenderPos.col, attacker.owner)) return true;

    // Special case: Rat can capture elephant, but elephant cannot capture rat
    if (attacker.animal === 'rat' && defender.animal === 'elephant') {
        // Rat in water can't capture elephant on land
        if (isWater(attackerPos.row, attackerPos.col) && !isWater(defenderPos.row, defenderPos.col)) return false;
        return true;
    }
    if (attacker.animal === 'elephant' && defender.animal === 'rat') return false;

    return RANK[attacker.animal] >= RANK[defender.animal];
}

export function getValidMoves(state: JungleState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece.owner !== state.currentPlayer) return [];
    const moves: Position[] = [];

    const dirs: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [dr, dc] of dirs) {
        let nr = pos.row + dr, nc = pos.col + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;

        // Can't enter own den
        if (isDen(nr, nc, piece.owner)) continue;

        // Lion and Tiger can jump over water
        if ((piece.animal === 'lion' || piece.animal === 'tiger') && isWater(nr, nc)) {
            // Jump across water
            while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && isWater(nr, nc)) {
                // Check if a rat is blocking the jump
                if (state.board[nr][nc]?.animal === 'rat') { nr = -1; break; }
                nr += dr; nc += dc;
            }
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        }

        // Non-rat pieces can't enter water
        if (piece.animal !== 'rat' && isWater(nr, nc)) continue;

        const target = state.board[nr][nc];
        if (!target) {
            moves.push({ row: nr, col: nc });
        } else if (target.owner !== piece.owner) {
            if (canCapture(piece, target, pos, { row: nr, col: nc })) {
                moves.push({ row: nr, col: nc });
            }
        }
    }
    return moves;
}

export function makeMove(state: JungleState, from: Position, to: Position): JungleState | null {
    if (state.gameOver) return null;
    const piece = state.board[from.row][from.col];
    if (!piece || piece.owner !== state.currentPlayer) return null;

    const valid = getValidMoves(state, from);
    if (!valid.some(m => m.row === to.row && m.col === to.col)) return null;

    const newBoard = state.board.map(row => [...row]);
    newBoard[to.row][to.col] = piece;
    newBoard[from.row][from.col] = null;

    const enemy = piece.owner === 'red' ? 'blue' : 'red';
    let winner: JunglePlayer | null = null;

    // Win by entering enemy den
    if (isDen(to.row, to.col, enemy)) winner = piece.owner;

    // Win by capturing all enemy pieces
    if (!winner) {
        let enemyHasPieces = false;
        for (let r = 0; r < ROWS; r++)
            for (let c = 0; c < COLS; c++)
                if (newBoard[r][c]?.owner === enemy) { enemyHasPieces = true; break; }
        if (!enemyHasPieces) winner = piece.owner;
    }

    return {
        board: newBoard,
        currentPlayer: enemy,
        lastMove: { from, to },
        winner,
        gameOver: !!winner,
    };
}

export function getMoveDescription(piece: JunglePiece, from: Position, to: Position): string {
    return `${piece.owner === 'red' ? '🔴' : '🔵'} ${ANIMAL_EMOJI[piece.animal]} (${from.col},${from.row})→(${to.col},${to.row})`;
}
