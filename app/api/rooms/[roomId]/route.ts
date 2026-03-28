import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import type { GameRoom } from '@/lib/types/room';

type Params = { params: Promise<{ roomId: string }> };

// GET /api/rooms/[roomId] — get room state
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

    return NextResponse.json({ room });
}

// PATCH /api/rooms/[roomId] — join room
export async function PATCH(req: NextRequest, { params }: Params) {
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
    if (room.status !== 'waiting') {
        return NextResponse.json({ error: 'Room is not accepting players' }, { status: 400 });
    }
    if (room.creator.email === session.user.email) {
        return NextResponse.json({ error: 'Cannot join your own room' }, { status: 400 });
    }
    if (room.opponent) {
        return NextResponse.json({ error: 'Room is full' }, { status: 400 });
    }

    // Assign sides
    let firstPlayer: string;
    let secondPlayer: string;
    if (room.sidePreference === 'first') {
        firstPlayer = room.creator.email;
        secondPlayer = session.user.email;
    } else if (room.sidePreference === 'second') {
        firstPlayer = session.user.email;
        secondPlayer = room.creator.email;
    } else {
        // random
        if (Math.random() < 0.5) {
            firstPlayer = room.creator.email;
            secondPlayer = session.user.email;
        } else {
            firstPlayer = session.user.email;
            secondPlayer = room.creator.email;
        }
    }

    await db.collection('rooms').updateOne(
        { roomId: roomId.toUpperCase() },
        {
            $set: {
                opponent: {
                    email: session.user.email,
                    name: session.user.name || 'Player',
                    image: session.user.image || undefined,
                },
                firstPlayer,
                secondPlayer,
                status: 'playing',
            },
        }
    );

    const updated = await db.collection<GameRoom>('rooms').findOne({
        roomId: roomId.toUpperCase(),
    });

    return NextResponse.json({ room: updated });
}

// DELETE /api/rooms/[roomId] — leave/close room
export async function DELETE(_req: NextRequest, { params }: Params) {
    const { roomId } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const db = await getDb();
    await db.collection('rooms').updateOne(
        { roomId: roomId.toUpperCase() },
        { $set: { status: 'finished' } }
    );

    return NextResponse.json({ ok: true });
}
