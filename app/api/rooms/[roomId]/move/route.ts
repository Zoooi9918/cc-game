import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import type { GameRoom } from '@/lib/types/room';

type Params = { params: Promise<{ roomId: string }> };

// POST /api/rooms/[roomId]/move — submit a move
export async function POST(req: NextRequest, { params }: Params) {
    const { roomId } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const db = await getDb();
    const room = await db.collection<GameRoom>('rooms').findOne({
        roomId: roomId.toUpperCase(),
    });

    if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }
    if (room.status !== 'playing') {
        return NextResponse.json({ error: 'Game not in progress' }, { status: 400 });
    }

    const email = session.user.email;
    if (email !== room.creator.email && email !== room.opponent?.email) {
        return NextResponse.json({ error: 'Not a player in this room' }, { status: 403 });
    }

    const body = await req.json();
    const { gameState, notation, moveCount } = body;

    await db.collection('rooms').updateOne(
        { roomId: roomId.toUpperCase() },
        {
            $set: {
                gameState,
                moveCount: moveCount ?? (room.moveCount + 1),
                lastMoveNotation: notation || '',
                lastMoveBy: email,
                lastMoveAt: new Date(),
            },
        }
    );

    return NextResponse.json({ ok: true, moveCount: moveCount ?? (room.moveCount + 1) });
}

// GET /api/rooms/[roomId]/move — poll for latest state
export async function GET(_req: NextRequest, { params }: Params) {
    const { roomId } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const db = await getDb();
    const room = await db.collection<GameRoom>('rooms').findOne({
        roomId: roomId.toUpperCase(),
    });

    if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    return NextResponse.json({
        gameState: room.gameState,
        moveCount: room.moveCount,
        lastMoveNotation: room.lastMoveNotation,
        lastMoveBy: room.lastMoveBy,
        status: room.status,
        firstPlayer: room.firstPlayer,
        secondPlayer: room.secondPlayer,
        opponent: room.opponent,
    });
}
