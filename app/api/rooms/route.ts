import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import { generateRoomId } from '@/lib/types/room';
import type { GameRoom, GameType, SidePreference } from '@/lib/types/room';

// POST /api/rooms — create a new room
export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await req.json();
    const gameType: GameType = body.gameType;
    const sidePreference: SidePreference = body.sidePreference || 'random';

    if (!gameType) {
        return NextResponse.json({ error: 'gameType required' }, { status: 400 });
    }

    const db = await getDb();

    // Generate unique room ID (retry if collision)
    let roomId = generateRoomId();
    let attempts = 0;
    while (await db.collection('rooms').findOne({ roomId, status: { $ne: 'finished' } })) {
        roomId = generateRoomId();
        if (++attempts > 10) {
            return NextResponse.json({ error: 'Could not generate room ID' }, { status: 500 });
        }
    }

    const room: GameRoom = {
        roomId,
        gameType,
        status: 'waiting',
        sidePreference,
        creator: {
            email: session.user.email,
            name: session.user.name || 'Player',
            image: session.user.image || undefined,
        },
        moveCount: 0,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
    };

    await db.collection('rooms').insertOne(room);

    return NextResponse.json({ roomId, room });
}

// GET /api/rooms — list my active rooms
export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const db = await getDb();
    const rooms = await db.collection('rooms').find({
        $or: [
            { 'creator.email': session.user.email },
            { 'opponent.email': session.user.email },
        ],
        status: { $ne: 'finished' },
        expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 }).limit(20).toArray();

    return NextResponse.json({ rooms });
}
