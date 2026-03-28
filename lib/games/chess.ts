export interface Position {
    row: number;
    col: number;
}

export type PieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';
export type ChessPlayer = 'white' | 'black';

export interface ChessPiece {
    type: PieceType;
    color: ChessPlayer;
    hasMoved: boolean;
}

export interface ChessState {
    board: (ChessPiece | null)[][];
    currentPlayer: ChessPlayer;
    enPassantTarget: Position | null;
    isCheck: boolean;
    isCheckmate: boolean;
    isStalemate: boolean;
    lastMove: { from: Position; to: Position } | null;
    capturedPieces: { white: PieceType[]; black: PieceType[] };
    promotionPending: { from: Position; to: Position } | null;
    winner: ChessPlayer | null;
    gameOver: boolean;
}

const PIECE_SYMBOLS: Record<ChessPlayer, Record<PieceType, string>> = {
    white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
    black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
};

export function getPieceSymbol(piece: ChessPiece): string {
    return PIECE_SYMBOLS[piece.color][piece.type];
}

export const COL_LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const ROW_LABELS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export function createInitialState(): ChessState {
    const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
    const backRow: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];

    for (let col = 0; col < 8; col++) {
        board[0][col] = { type: backRow[col], color: 'black', hasMoved: false };
        board[1][col] = { type: 'pawn', color: 'black', hasMoved: false };
        board[6][col] = { type: 'pawn', color: 'white', hasMoved: false };
        board[7][col] = { type: backRow[col], color: 'white', hasMoved: false };
    }

    return {
        board,
        currentPlayer: 'white',
        enPassantTarget: null,
        isCheck: false,
        isCheckmate: false,
        isStalemate: false,
        lastMove: null,
        capturedPieces: { white: [], black: [] },
        promotionPending: null,
        winner: null,
        gameOver: false,
    };
}

function inBounds(row: number, col: number): boolean {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
    return board.map(row => row.map(cell => cell ? { ...cell } : null));
}

function findKing(board: (ChessPiece | null)[][], color: ChessPlayer): Position | null {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.type === 'king' && p.color === color) return { row: r, col: c };
        }
    }
    return null;
}

function getPseudoLegalMoves(board: (ChessPiece | null)[][], pos: Position, enPassant: Position | null): Position[] {
    const piece = board[pos.row][pos.col];
    if (!piece) return [];
    const moves: Position[] = [];
    const { row, col } = pos;
    const enemy = piece.color === 'white' ? 'black' : 'white';

    switch (piece.type) {
        case 'pawn': {
            const dir = piece.color === 'white' ? -1 : 1;
            const startRow = piece.color === 'white' ? 6 : 1;
            if (inBounds(row + dir, col) && !board[row + dir][col]) {
                moves.push({ row: row + dir, col });
                if (row === startRow && !board[row + 2 * dir][col]) {
                    moves.push({ row: row + 2 * dir, col });
                }
            }
            for (const dc of [-1, 1]) {
                const nr = row + dir, nc = col + dc;
                if (inBounds(nr, nc)) {
                    if (board[nr][nc]?.color === enemy) moves.push({ row: nr, col: nc });
                    if (enPassant && enPassant.row === nr && enPassant.col === nc) moves.push({ row: nr, col: nc });
                }
            }
            break;
        }
        case 'knight': {
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
                const nr = row + dr, nc = col + dc;
                if (inBounds(nr, nc) && board[nr][nc]?.color !== piece.color) moves.push({ row: nr, col: nc });
            }
            break;
        }
        case 'bishop': {
            for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                let nr = row + dr, nc = col + dc;
                while (inBounds(nr, nc)) {
                    if (board[nr][nc]) {
                        if (board[nr][nc]!.color === enemy) moves.push({ row: nr, col: nc });
                        break;
                    }
                    moves.push({ row: nr, col: nc });
                    nr += dr; nc += dc;
                }
            }
            break;
        }
        case 'rook': {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                let nr = row + dr, nc = col + dc;
                while (inBounds(nr, nc)) {
                    if (board[nr][nc]) {
                        if (board[nr][nc]!.color === enemy) moves.push({ row: nr, col: nc });
                        break;
                    }
                    moves.push({ row: nr, col: nc });
                    nr += dr; nc += dc;
                }
            }
            break;
        }
        case 'queen': {
            for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
                let nr = row + dr, nc = col + dc;
                while (inBounds(nr, nc)) {
                    if (board[nr][nc]) {
                        if (board[nr][nc]!.color === enemy) moves.push({ row: nr, col: nc });
                        break;
                    }
                    moves.push({ row: nr, col: nc });
                    nr += dr; nc += dc;
                }
            }
            break;
        }
        case 'king': {
            for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
                const nr = row + dr, nc = col + dc;
                if (inBounds(nr, nc) && board[nr][nc]?.color !== piece.color) moves.push({ row: nr, col: nc });
            }
            if (!piece.hasMoved) {
                const r = row;
                const kRook = board[r][7];
                if (kRook?.type === 'rook' && kRook.color === piece.color && !kRook.hasMoved && !board[r][5] && !board[r][6]) {
                    moves.push({ row: r, col: 6 });
                }
                const qRook = board[r][0];
                if (qRook?.type === 'rook' && qRook.color === piece.color && !qRook.hasMoved && !board[r][1] && !board[r][2] && !board[r][3]) {
                    moves.push({ row: r, col: 2 });
                }
            }
            break;
        }
    }
    return moves;
}

function isSquareAttacked(board: (ChessPiece | null)[][], pos: Position, byColor: ChessPlayer): boolean {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (!piece || piece.color !== byColor) continue;

            if (piece.type === 'pawn') {
                const dir = byColor === 'white' ? -1 : 1;
                if (r + dir === pos.row && Math.abs(c - pos.col) === 1) return true;
            } else if (piece.type === 'king') {
                if (Math.abs(r - pos.row) <= 1 && Math.abs(c - pos.col) <= 1 && (r !== pos.row || c !== pos.col)) return true;
            } else {
                const moves = getPseudoLegalMoves(board, { row: r, col: c }, null);
                if (moves.some(m => m.row === pos.row && m.col === pos.col)) return true;
            }
        }
    }
    return false;
}

export function isInCheck(board: (ChessPiece | null)[][], color: ChessPlayer): boolean {
    const king = findKing(board, color);
    if (!king) return false;
    const enemy = color === 'white' ? 'black' : 'white';
    return isSquareAttacked(board, king, enemy);
}

export function getValidMoves(state: ChessState, pos: Position): Position[] {
    const piece = state.board[pos.row][pos.col];
    if (!piece || piece.color !== state.currentPlayer) return [];

    const pseudoMoves = getPseudoLegalMoves(state.board, pos, state.enPassantTarget);
    const validMoves: Position[] = [];
    const enemy = piece.color === 'white' ? 'black' : 'white';

    for (const move of pseudoMoves) {
        const newBoard = cloneBoard(state.board);

        // En passant capture
        if (piece.type === 'pawn' && state.enPassantTarget &&
            move.row === state.enPassantTarget.row && move.col === state.enPassantTarget.col) {
            const capturedRow = piece.color === 'white' ? move.row + 1 : move.row - 1;
            newBoard[capturedRow][move.col] = null;
        }

        newBoard[move.row][move.col] = { ...piece, hasMoved: true };
        newBoard[pos.row][pos.col] = null;

        // Castling
        if (piece.type === 'king' && Math.abs(move.col - pos.col) === 2) {
            if (isInCheck(state.board, piece.color)) continue;
            const isKingSide = move.col > pos.col;
            const throughCol = isKingSide ? 5 : 3;
            if (isSquareAttacked(state.board, { row: pos.row, col: throughCol }, enemy)) continue;
            const rookCol = isKingSide ? 7 : 0;
            const newRookCol = isKingSide ? 5 : 3;
            newBoard[pos.row][newRookCol] = { ...newBoard[pos.row][rookCol]!, hasMoved: true };
            newBoard[pos.row][rookCol] = null;
        }

        if (!isInCheck(newBoard, piece.color)) {
            validMoves.push(move);
        }
    }

    return validMoves;
}

export function makeMove(state: ChessState, from: Position, to: Position, promoteTo?: PieceType): ChessState | null {
    if (state.gameOver && !state.promotionPending) return null;

    const piece = state.board[from.row][from.col];
    if (!piece || piece.color !== state.currentPlayer) return null;

    const validMoves = getValidMoves(state, from);
    if (!validMoves.some(m => m.row === to.row && m.col === to.col)) return null;

    const newBoard = cloneBoard(state.board);
    const enemy = piece.color === 'white' ? 'black' : 'white';
    const newCaptured = { white: [...state.capturedPieces.white], black: [...state.capturedPieces.black] };
    let newEnPassant: Position | null = null;

    const targetPiece = newBoard[to.row][to.col];
    if (targetPiece) newCaptured[enemy].push(targetPiece.type);

    // En passant capture
    if (piece.type === 'pawn' && state.enPassantTarget &&
        to.row === state.enPassantTarget.row && to.col === state.enPassantTarget.col) {
        const capturedRow = piece.color === 'white' ? to.row + 1 : to.row - 1;
        newCaptured[enemy].push('pawn');
        newBoard[capturedRow][to.col] = null;
    }

    // Pawn double move sets en passant
    if (piece.type === 'pawn' && Math.abs(to.row - from.row) === 2) {
        newEnPassant = { row: (from.row + to.row) / 2, col: from.col };
    }

    // Castling - move rook
    if (piece.type === 'king' && Math.abs(to.col - from.col) === 2) {
        const isKingSide = to.col > from.col;
        const rookCol = isKingSide ? 7 : 0;
        const newRookCol = isKingSide ? 5 : 3;
        newBoard[from.row][newRookCol] = { ...newBoard[from.row][rookCol]!, hasMoved: true };
        newBoard[from.row][rookCol] = null;
    }

    newBoard[to.row][to.col] = { ...piece, hasMoved: true };
    newBoard[from.row][from.col] = null;

    // Pawn promotion
    const promotionRow = piece.color === 'white' ? 0 : 7;
    if (piece.type === 'pawn' && to.row === promotionRow) {
        if (!promoteTo) {
            return {
                ...state,
                board: newBoard,
                promotionPending: { from, to },
                capturedPieces: newCaptured,
                lastMove: { from, to },
                enPassantTarget: newEnPassant,
            };
        }
        newBoard[to.row][to.col] = { type: promoteTo, color: piece.color, hasMoved: true };
    }

    return finalizeMoveState(state, newBoard, enemy, newEnPassant, newCaptured, from, to, piece.color);
}

export function completePromotion(state: ChessState, promoteTo: PieceType): ChessState | null {
    if (!state.promotionPending) return null;
    const { from, to } = state.promotionPending;
    const newBoard = cloneBoard(state.board);
    const piece = newBoard[to.row][to.col];
    if (!piece) return null;

    newBoard[to.row][to.col] = { type: promoteTo, color: piece.color, hasMoved: true };
    const enemy = piece.color === 'white' ? 'black' : 'white';

    return finalizeMoveState(state, newBoard, enemy, state.enPassantTarget, state.capturedPieces, from, to, piece.color);
}

function finalizeMoveState(
    prevState: ChessState,
    newBoard: (ChessPiece | null)[][],
    enemy: ChessPlayer,
    enPassant: Position | null,
    captured: { white: PieceType[]; black: PieceType[] },
    from: Position,
    to: Position,
    moverColor: ChessPlayer,
): ChessState {
    const enemyInCheck = isInCheck(newBoard, enemy);

    let enemyHasLegalMoves = false;
    outer:
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = newBoard[r][c];
            if (p && p.color === enemy) {
                const tempState: ChessState = {
                    ...prevState,
                    board: newBoard,
                    currentPlayer: enemy,
                    enPassantTarget: enPassant,
                    promotionPending: null,
                };
                if (getValidMoves(tempState, { row: r, col: c }).length > 0) {
                    enemyHasLegalMoves = true;
                    break outer;
                }
            }
        }
    }

    const isCheckmate = enemyInCheck && !enemyHasLegalMoves;
    const isStalemate = !enemyInCheck && !enemyHasLegalMoves;

    return {
        board: newBoard,
        currentPlayer: enemy,
        enPassantTarget: enPassant,
        isCheck: enemyInCheck,
        isCheckmate,
        isStalemate,
        lastMove: { from, to },
        capturedPieces: captured,
        promotionPending: null,
        winner: isCheckmate ? moverColor : null,
        gameOver: isCheckmate || isStalemate,
    };
}

export function getMoveNotation(state: ChessState, from: Position, to: Position): string {
    const piece = state.board[from.row][from.col];
    if (!piece) return '';

    const pieceNames: Record<PieceType, string> = {
        king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: '',
    };

    const targetCol = COL_LABELS[to.col];
    const targetRow = ROW_LABELS[to.row];
    const isCapture = !!state.board[to.row][to.col] ||
        (piece.type === 'pawn' && state.enPassantTarget && to.row === state.enPassantTarget.row && to.col === state.enPassantTarget.col);

    if (piece.type === 'king' && Math.abs(to.col - from.col) === 2) {
        return to.col > from.col ? 'O-O' : 'O-O-O';
    }
    if (piece.type === 'pawn') {
        return isCapture ? `${COL_LABELS[from.col]}x${targetCol}${targetRow}` : `${targetCol}${targetRow}`;
    }
    return `${pieceNames[piece.type]}${isCapture ? 'x' : ''}${targetCol}${targetRow}`;
}
