export interface Position {
    row: number;
    col: number;
}

export type ShogiPlayer = 'sente' | 'gote'; // sente=first/black, gote=second/white
export type ShogiPieceType = 'king' | 'rook' | 'bishop' | 'gold' | 'silver' | 'knight' | 'lance' | 'pawn';
export type PromotedType = 'prook' | 'pbishop' | 'psilver' | 'pknight' | 'plance' | 'ppawn';

export interface ShogiPiece {
    type: ShogiPieceType | PromotedType;
    owner: ShogiPlayer;
}

export interface ShogiState {
    board: (ShogiPiece | null)[][];
    currentPlayer: ShogiPlayer;
    hand: { sente: (ShogiPieceType)[]; gote: (ShogiPieceType)[] };
    lastMove: { from: Position | null; to: Position } | null;
    isCheck: boolean;
    isCheckmate: boolean;
    winner: ShogiPlayer | null;
    gameOver: boolean;
}

const PIECE_CHARS: Record<string, string> = {
    king: '王', rook: '飛', bishop: '角', gold: '金', silver: '銀', knight: '桂', lance: '香', pawn: '歩',
    prook: '龍', pbishop: '馬', psilver: '全', pknight: '圭', plance: '杏', ppawn: 'と',
};

export function getPieceChar(piece: ShogiPiece): string {
    return PIECE_CHARS[piece.type] || '?';
}

export function isPromoted(type: string): boolean {
    return type.startsWith('p') && type !== 'pawn';
}

export function getBaseType(type: ShogiPieceType | PromotedType): ShogiPieceType {
    const map: Record<string, ShogiPieceType> = {
        prook: 'rook', pbishop: 'bishop', psilver: 'silver', pknight: 'knight', plance: 'lance', ppawn: 'pawn',
    };
    return map[type] || type as ShogiPieceType;
}

function canPromote(type: ShogiPieceType | PromotedType): boolean {
    return ['rook', 'bishop', 'silver', 'knight', 'lance', 'pawn'].includes(type);
}

export function getPromotedType(type: ShogiPieceType): PromotedType | null {
    const map: Record<string, PromotedType> = {
        rook: 'prook', bishop: 'pbishop', silver: 'psilver', knight: 'pknight', lance: 'plance', pawn: 'ppawn',
    };
    return map[type] || null;
}

export function createInitialState(): ShogiState {
    const board: (ShogiPiece | null)[][] = Array.from({ length: 9 }, () => Array(9).fill(null));

    // Gote (top, rows 0-2)
    const goteBack: (ShogiPieceType)[] = ['lance', 'knight', 'silver', 'gold', 'king', 'gold', 'silver', 'knight', 'lance'];
    goteBack.forEach((type, c) => { board[0][c] = { type, owner: 'gote' }; });
    board[1][1] = { type: 'bishop', owner: 'gote' };
    board[1][7] = { type: 'rook', owner: 'gote' };
    for (let c = 0; c < 9; c++) board[2][c] = { type: 'pawn', owner: 'gote' };

    // Sente (bottom, rows 6-8)
    const senteBack: (ShogiPieceType)[] = ['lance', 'knight', 'silver', 'gold', 'king', 'gold', 'silver', 'knight', 'lance'];
    senteBack.forEach((type, c) => { board[8][c] = { type, owner: 'sente' }; });
    board[7][7] = { type: 'bishop', owner: 'sente' };
    board[7][1] = { type: 'rook', owner: 'sente' };
    for (let c = 0; c < 9; c++) board[6][c] = { type: 'pawn', owner: 'sente' };

    return {
        board,
        currentPlayer: 'sente',
        hand: { sente: [], gote: [] },
        lastMove: null,
        isCheck: false,
        isCheckmate: false,
        winner: null,
        gameOver: false,
    };
}

function inBounds(r: number, c: number): boolean {
    return r >= 0 && r < 9 && c >= 0 && c < 9;
}

function cloneBoard(board: (ShogiPiece | null)[][]): (ShogiPiece | null)[][] {
    return board.map(row => row.map(cell => cell ? { ...cell } : null));
}

function getMoveDirs(piece: ShogiPiece): { steps: [number, number][]; slides: [number, number][] } {
    const d = piece.owner === 'sente' ? -1 : 1;
    const steps: [number, number][] = [];
    const slides: [number, number][] = [];

    switch (piece.type) {
        case 'king':
            steps.push([-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]);
            break;
        case 'gold': case 'ppawn': case 'plance': case 'pknight': case 'psilver':
            steps.push([d, -1], [d, 0], [d, 1], [0, -1], [0, 1], [-d, 0]);
            break;
        case 'silver':
            steps.push([d, -1], [d, 0], [d, 1], [-d, -1], [-d, 1]);
            break;
        case 'knight':
            steps.push([2 * d, -1], [2 * d, 1]);
            break;
        case 'lance':
            slides.push([d, 0]);
            break;
        case 'pawn':
            steps.push([d, 0]);
            break;
        case 'rook':
            slides.push([-1, 0], [1, 0], [0, -1], [0, 1]);
            break;
        case 'bishop':
            slides.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
            break;
        case 'prook':
            slides.push([-1, 0], [1, 0], [0, -1], [0, 1]);
            steps.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
            break;
        case 'pbishop':
            slides.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
            steps.push([-1, 0], [1, 0], [0, -1], [0, 1]);
            break;
    }
    return { steps, slides };
}

function getPseudoMoves(board: (ShogiPiece | null)[][], pos: Position): Position[] {
    const piece = board[pos.row][pos.col];
    if (!piece) return [];
    const moves: Position[] = [];
    const { steps, slides } = getMoveDirs(piece);

    for (const [dr, dc] of steps) {
        const nr = pos.row + dr, nc = pos.col + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.owner !== piece.owner) moves.push({ row: nr, col: nc });
    }
    for (const [dr, dc] of slides) {
        let nr = pos.row + dr, nc = pos.col + dc;
        while (inBounds(nr, nc)) {
            if (board[nr][nc]) {
                if (board[nr][nc]!.owner !== piece.owner) moves.push({ row: nr, col: nc });
                break;
            }
            moves.push({ row: nr, col: nc });
            nr += dr; nc += dc;
        }
    }
    return moves;
}

function findKing(board: (ShogiPiece | null)[][], player: ShogiPlayer): Position | null {
    for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++)
            if (board[r][c]?.type === 'king' && board[r][c]?.owner === player) return { row: r, col: c };
    return null;
}

function isKingAttacked(board: (ShogiPiece | null)[][], player: ShogiPlayer): boolean {
    const king = findKing(board, player);
    if (!king) return true;
    const enemy = player === 'sente' ? 'gote' : 'sente';
    for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++)
            if (board[r][c]?.owner === enemy) {
                const attacks = getPseudoMoves(board, { row: r, col: c });
                if (attacks.some(m => m.row === king.row && m.col === king.col)) return true;
            }
    return false;
}

export function getValidMoves(state: ShogiState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece.owner !== state.currentPlayer) return [];
    const pseudo = getPseudoMoves(state.board, pos);
    return pseudo.filter(move => {
        const nb = cloneBoard(state.board);
        nb[move.row][move.col] = piece;
        nb[pos.row][pos.col] = null;
        return !isKingAttacked(nb, state.currentPlayer);
    });
}

export function getDropTargets(state: ShogiState, pieceType: ShogiPieceType): Position[] {
    const targets: Position[] = [];
    const player = state.currentPlayer;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (state.board[r][c]) continue;
            // Pawns and lances can't drop on last rank
            if (pieceType === 'pawn' || pieceType === 'lance') {
                if ((player === 'sente' && r === 0) || (player === 'gote' && r === 8)) continue;
            }
            // Knights can't drop on last two ranks
            if (pieceType === 'knight') {
                if (player === 'sente' && r <= 1) continue;
                if (player === 'gote' && r >= 7) continue;
            }
            // Two pawns rule: no dropping pawn in column that already has an unpromoted pawn of same owner
            if (pieceType === 'pawn') {
                let hasPawn = false;
                for (let rr = 0; rr < 9; rr++) {
                    if (state.board[rr][c]?.type === 'pawn' && state.board[rr][c]?.owner === player) { hasPawn = true; break; }
                }
                if (hasPawn) continue;
            }
            const nb = cloneBoard(state.board);
            nb[r][c] = { type: pieceType, owner: player };
            if (!isKingAttacked(nb, player)) targets.push({ row: r, col: c });
        }
    }
    return targets;
}

export function shouldPromote(piece: ShogiPiece, fromRow: number, toRow: number): 'must' | 'may' | 'no' {
    if (!canPromote(piece.type) || isPromoted(piece.type)) return 'no';
    const inZone = piece.owner === 'sente' ? (r: number) => r <= 2 : (r: number) => r >= 6;
    if (!inZone(fromRow) && !inZone(toRow)) return 'no';
    // Must promote if pawn/lance on last rank, knight on last two ranks
    if (piece.type === 'pawn' || piece.type === 'lance') {
        if ((piece.owner === 'sente' && toRow === 0) || (piece.owner === 'gote' && toRow === 8)) return 'must';
    }
    if (piece.type === 'knight') {
        if ((piece.owner === 'sente' && toRow <= 1) || (piece.owner === 'gote' && toRow >= 7)) return 'must';
    }
    return 'may';
}

export function makeMove(state: ShogiState, from: Position, to: Position, promote: boolean = false): ShogiState | null {
    if (state.gameOver) return null;
    const piece = state.board[from.row][from.col];
    if (!piece || piece.owner !== state.currentPlayer) return null;

    const nb = cloneBoard(state.board);
    const enemy = state.currentPlayer === 'sente' ? 'gote' : 'sente';
    const newHand = { sente: [...state.hand.sente], gote: [...state.hand.gote] };

    const captured = nb[to.row][to.col];
    if (captured) {
        newHand[state.currentPlayer].push(getBaseType(captured.type));
    }

    let newType = piece.type;
    if (promote) {
        const promoted = getPromotedType(piece.type as ShogiPieceType);
        if (promoted) newType = promoted;
    }

    nb[to.row][to.col] = { type: newType, owner: piece.owner };
    nb[from.row][from.col] = null;

    const enemyInCheck = isKingAttacked(nb, enemy);
    let hasLegalMoves = false;
    outer: for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++)
            if (nb[r][c]?.owner === enemy) {
                const ms = getPseudoMoves(nb, { row: r, col: c });
                for (const m of ms) {
                    const tb = cloneBoard(nb);
                    tb[m.row][m.col] = nb[r][c];
                    tb[r][c] = null;
                    if (!isKingAttacked(tb, enemy)) { hasLegalMoves = true; break outer; }
                }
            }
    // Also check drops
    if (!hasLegalMoves) {
        const handPieces = newHand[enemy];
        const uniquePieces = [...new Set(handPieces)];
        for (const pt of uniquePieces) {
            if (hasLegalMoves) break;
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    if (nb[r][c]) continue;
                    const tb = cloneBoard(nb);
                    tb[r][c] = { type: pt, owner: enemy };
                    if (!isKingAttacked(tb, enemy)) { hasLegalMoves = true; break; }
                }
                if (hasLegalMoves) break;
            }
        }
    }

    return {
        board: nb,
        currentPlayer: enemy,
        hand: newHand,
        lastMove: { from, to },
        isCheck: enemyInCheck,
        isCheckmate: enemyInCheck && !hasLegalMoves,
        winner: (enemyInCheck && !hasLegalMoves) ? state.currentPlayer : null,
        gameOver: enemyInCheck && !hasLegalMoves,
    };
}

export function makeDrop(state: ShogiState, pieceType: ShogiPieceType, to: Position): ShogiState | null {
    if (state.gameOver) return null;
    if (state.board[to.row][to.col]) return null;

    const nb = cloneBoard(state.board);
    nb[to.row][to.col] = { type: pieceType, owner: state.currentPlayer };

    const newHand = { sente: [...state.hand.sente], gote: [...state.hand.gote] };
    const idx = newHand[state.currentPlayer].indexOf(pieceType);
    if (idx === -1) return null;
    newHand[state.currentPlayer].splice(idx, 1);

    const enemy = state.currentPlayer === 'sente' ? 'gote' : 'sente';
    const enemyInCheck = isKingAttacked(nb, enemy);

    return {
        board: nb,
        currentPlayer: enemy,
        hand: newHand,
        lastMove: { from: null, to },
        isCheck: enemyInCheck,
        isCheckmate: false,
        winner: null,
        gameOver: false,
    };
}

export function getMoveDescription(piece: ShogiPiece, to: Position, isDrop: boolean, promoted: boolean): string {
    const colLabel = 9 - to.col;
    const rowLabels = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const action = isDrop ? '*' : promoted ? '+' : '';
    return `${piece.owner === 'sente' ? '☖' : '☗'} ${PIECE_CHARS[piece.type]}${action} ${colLabel}${rowLabels[to.row]}`;
}
