export type GameType =
    | 'chess' | 'xiangqi' | 'shogi' | 'gomoku' | 'go'
    | 'chinese-checkers' | 'morris' | 'jungle' | 'junqi' | 'fanorona';

export type SidePreference = 'first' | 'second' | 'random';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomPlayer {
    email: string;
    name: string;
    image?: string;
}

export interface GameRoom {
    roomId: string;           // 6-char alphanumeric code
    gameType: GameType;
    status: RoomStatus;
    sidePreference: SidePreference;

    creator: RoomPlayer;
    opponent?: RoomPlayer;

    // Assigned after opponent joins
    firstPlayer?: string;     // email of 先手
    secondPlayer?: string;    // email of 后手

    // Game state (full serialized state)
    gameState?: unknown;
    moveCount: number;
    lastMoveNotation?: string;
    lastMoveBy?: string;      // email
    lastMoveAt?: Date;

    createdAt: Date;
    expiresAt: Date;          // TTL — rooms expire after 24h
}

// What the first/second player is called per game
export const GAME_ROLES: Record<GameType, { first: [string, string]; second: [string, string] }> = {
    chess: { first: ['♔ White', '♔ 白方'], second: ['♚ Black', '♚ 黑方'] },
    xiangqi: { first: ['紅 Red', '紅 红方'], second: ['黑 Black', '黑 黑方'] },
    shogi: { first: ['☗ Sente', '☗ 先手'], second: ['☖ Gote', '☖ 后手'] },
    gomoku: { first: ['● Black', '● 黑方'], second: ['○ White', '○ 白方'] },
    go: { first: ['● Black', '● 黑方'], second: ['○ White', '○ 白方'] },
    'chinese-checkers': { first: ['🔴 Red', '🔴 红方'], second: ['🔵 Blue', '🔵 蓝方'] },
    morris: { first: ['⚫ Black', '⚫ 黑方'], second: ['⚪ White', '⚪ 白方'] },
    jungle: { first: ['🔴 Red', '🔴 红方'], second: ['🔵 Blue', '🔵 蓝方'] },
    junqi: { first: ['🔴 Red', '🔴 红方'], second: ['🔵 Blue', '🔵 蓝方'] },
    fanorona: { first: ['⚪ White', '⚪ 白方'], second: ['⚫ Black', '⚫ 黑方'] },
};

export const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

export function generateRoomId(): string {
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
    }
    return code;
}
