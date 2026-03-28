// Nine Men's Morris (直棋)
export type MorrisPlayer = 'white' | 'black';
export type Phase = 'placing' | 'moving' | 'flying';

export interface MorrisState {
    board: (MorrisPlayer | null)[];  // 24 positions
    currentPlayer: MorrisPlayer;
    phase: { white: Phase; black: Phase };
    piecesInHand: { white: number; black: number };
    piecesOnBoard: { white: number; black: number };
    millFormed: boolean; // true if current player just formed a mill and needs to remove
    lastMove: number | null;
    winner: MorrisPlayer | null;
    gameOver: boolean;
}

// Board layout: 3 concentric squares connected by mid-point lines
// Positions numbered 0-23
//  0 -------- 1 -------- 2
//  |  3 ----- 4 ----- 5  |
//  |  |  6 -- 7 -- 8  |  |
//  9 -10 -11     12-13-14
//  |  |  15-16--17 |  |
//  |  18----19----20  |
//  21-------22-------23

const ADJACENCY: number[][] = [
    [1, 9],         // 0
    [0, 2, 4],      // 1
    [1, 14],        // 2
    [4, 10],        // 3
    [1, 3, 5, 7],   // 4
    [4, 13],        // 5
    [7, 11],        // 6
    [4, 6, 8],      // 7
    [7, 12],        // 8
    [0, 10, 21],    // 9
    [3, 9, 11, 18], // 10
    [6, 10, 15],    // 11
    [8, 13, 17],    // 12
    [5, 12, 14, 20],// 13
    [2, 13, 23],    // 14
    [11, 16],       // 15
    [15, 17, 19],   // 16
    [12, 16],       // 17
    [10, 19],       // 18
    [16, 18, 20, 22], // 19
    [13, 19],       // 20
    [9, 22],        // 21
    [19, 21, 23],   // 22
    [14, 22],       // 23
];

const MILLS: number[][] = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [9, 10, 11], [12, 13, 14], [15, 16, 17],
    [18, 19, 20], [21, 22, 23],
    [0, 9, 21], [3, 10, 18], [6, 11, 15],
    [1, 4, 7], [16, 19, 22], [8, 12, 17],
    [5, 13, 20], [2, 14, 23],
];

// Position coordinates for rendering (normalized 0-6 grid)
export const POSITION_COORDS: [number, number][] = [
    [0, 0], [3, 0], [6, 0],     // 0,1,2
    [1, 1], [3, 1], [5, 1],     // 3,4,5
    [2, 2], [3, 2], [4, 2],     // 6,7,8
    [0, 3], [1, 3], [2, 3],     // 9,10,11
    [4, 3], [5, 3], [6, 3],     // 12,13,14
    [2, 4], [3, 4], [4, 4],     // 15,16,17
    [1, 5], [3, 5], [5, 5],     // 18,19,20
    [0, 6], [3, 6], [6, 6],     // 21,22,23
];

export const LINES: [number, number][] = [
    [0, 1], [1, 2],
    [3, 4], [4, 5],
    [6, 7], [7, 8],
    [9, 10], [10, 11],
    [12, 13], [13, 14],
    [15, 16], [16, 17],
    [18, 19], [19, 20],
    [21, 22], [22, 23],
    [0, 9], [9, 21],
    [3, 10], [10, 18],
    [6, 11], [11, 15],
    [1, 4], [4, 7],
    [16, 19], [19, 22],
    [8, 12], [12, 17],
    [5, 13], [13, 20],
    [2, 14], [14, 23],
];

function isPartOfMill(board: (MorrisPlayer | null)[], pos: number, player: MorrisPlayer): boolean {
    return MILLS.some(mill => mill.includes(pos) && mill.every(i => board[i] === player));
}

function allInMill(board: (MorrisPlayer | null)[], player: MorrisPlayer): boolean {
    for (let i = 0; i < 24; i++) {
        if (board[i] === player && !isPartOfMill(board, i, player)) return false;
    }
    return true;
}

export function createInitialState(): MorrisState {
    return {
        board: Array(24).fill(null),
        currentPlayer: 'white',
        phase: { white: 'placing', black: 'placing' },
        piecesInHand: { white: 9, black: 9 },
        piecesOnBoard: { white: 0, black: 0 },
        millFormed: false,
        lastMove: null,
        winner: null,
        gameOver: false,
    };
}

export function getRemovablePositions(state: MorrisState): number[] {
    const enemy = state.currentPlayer === 'white' ? 'black' : 'white';
    const allMilled = allInMill(state.board, enemy);
    const removable: number[] = [];
    for (let i = 0; i < 24; i++) {
        if (state.board[i] === enemy) {
            if (allMilled || !isPartOfMill(state.board, i, enemy)) {
                removable.push(i);
            }
        }
    }
    return removable;
}

export function removePiece(state: MorrisState, pos: number): MorrisState | null {
    if (!state.millFormed) return null;
    const enemy = state.currentPlayer === 'white' ? 'black' : 'white';
    if (state.board[pos] !== enemy) return null;

    const removable = getRemovablePositions(state);
    if (!removable.includes(pos)) return null;

    const newBoard = [...state.board];
    newBoard[pos] = null;
    const newOnBoard = { ...state.piecesOnBoard, [enemy]: state.piecesOnBoard[enemy] - 1 };

    // Update phase
    const newPhase = { ...state.phase };
    if (newPhase[enemy] === 'moving' && newOnBoard[enemy] === 3 && state.piecesInHand[enemy] === 0) {
        newPhase[enemy] = 'flying';
    }

    // Check win: enemy has fewer than 3 pieces (and placing phase is done)
    let winner: MorrisPlayer | null = null;
    if (newOnBoard[enemy] < 3 && state.piecesInHand[enemy] === 0) {
        winner = state.currentPlayer;
    }

    return {
        ...state,
        board: newBoard,
        currentPlayer: enemy,
        piecesOnBoard: newOnBoard,
        phase: newPhase,
        millFormed: false,
        lastMove: pos,
        winner,
        gameOver: !!winner,
    };
}

export function getValidMoves(state: MorrisState, pos: number): number[] {
    if (state.millFormed) return [];
    const player = state.currentPlayer;
    const piece = state.board[pos];
    if (!piece || piece !== player) return [];

    const phase = state.phase[player];
    if (phase === 'placing') return [];

    if (phase === 'flying') {
        return Array.from({ length: 24 }, (_, i) => i).filter(i => state.board[i] === null);
    }

    return ADJACENCY[pos].filter(i => state.board[i] === null);
}

export function canPlayerMove(state: MorrisState): boolean {
    const player = state.currentPlayer;
    if (state.phase[player] === 'placing') return true;
    for (let i = 0; i < 24; i++) {
        if (state.board[i] === player && getValidMoves(state, i).length > 0) return true;
    }
    return false;
}

export function placePiece(state: MorrisState, pos: number): MorrisState | null {
    if (state.gameOver || state.millFormed) return null;
    if (state.phase[state.currentPlayer] !== 'placing') return null;
    if (state.board[pos] !== null) return null;

    const newBoard = [...state.board];
    newBoard[pos] = state.currentPlayer;
    const newInHand = { ...state.piecesInHand, [state.currentPlayer]: state.piecesInHand[state.currentPlayer] - 1 };
    const newOnBoard = { ...state.piecesOnBoard, [state.currentPlayer]: state.piecesOnBoard[state.currentPlayer] + 1 };
    const newPhase = { ...state.phase };
    if (newInHand[state.currentPlayer] === 0) {
        newPhase[state.currentPlayer] = newOnBoard[state.currentPlayer] <= 3 ? 'flying' : 'moving';
    }

    const formedMill = isPartOfMill(newBoard, pos, state.currentPlayer);
    const enemy = state.currentPlayer === 'white' ? 'black' : 'white';

    let newState: MorrisState = {
        ...state,
        board: newBoard,
        piecesInHand: newInHand,
        piecesOnBoard: newOnBoard,
        phase: newPhase,
        millFormed: formedMill,
        lastMove: pos,
    };

    if (!formedMill) {
        newState.currentPlayer = enemy;
        // Check if enemy can move
        if (newPhase[enemy] !== 'placing' && newInHand[enemy] === 0) {
            const tempState = { ...newState };
            if (!canPlayerMove(tempState)) {
                newState.winner = state.currentPlayer;
                newState.gameOver = true;
            }
        }
    }

    return newState;
}

export function movePiece(state: MorrisState, from: number, to: number): MorrisState | null {
    if (state.gameOver || state.millFormed) return null;
    if (state.phase[state.currentPlayer] === 'placing') return null;
    if (state.board[from] !== state.currentPlayer || state.board[to] !== null) return null;

    const valid = getValidMoves(state, from);
    if (!valid.includes(to)) return null;

    const newBoard = [...state.board];
    newBoard[to] = state.currentPlayer;
    newBoard[from] = null;

    const formedMill = isPartOfMill(newBoard, to, state.currentPlayer);
    const enemy = state.currentPlayer === 'white' ? 'black' : 'white';

    let newState: MorrisState = {
        ...state,
        board: newBoard,
        millFormed: formedMill,
        lastMove: to,
    };

    if (!formedMill) {
        newState.currentPlayer = enemy;
        if (!canPlayerMove(newState)) {
            newState.winner = state.currentPlayer;
            newState.gameOver = true;
        }
    }

    return newState;
}

export function getMoveDescription(pos: number, player: MorrisPlayer, action: string): string {
    const [x, y] = POSITION_COORDS[pos];
    return `${player === 'white' ? '○' : '●'} ${action} (${x},${y})`;
}
