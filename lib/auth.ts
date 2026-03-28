import type { AuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { getDb, isDbConfigured } from './mongodb';

export const authOptions: AuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID ?? '',
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        }),
    ],
    callbacks: {
        async signIn({ user, account }) {
            if (!isDbConfigured()) return true;
            try {
                const db = await getDb();
                await db.collection('users').updateOne(
                    { email: user.email },
                    {
                        $set: {
                            name: user.name,
                            image: user.image,
                            googleId: account?.providerAccountId,
                            lastLogin: new Date(),
                        },
                        $setOnInsert: {
                            email: user.email,
                            gamesPlayed: 0,
                            createdAt: new Date(),
                        },
                    },
                    { upsert: true }
                );
            } catch {
                // Don't block sign-in if DB fails
            }
            return true;
        },
        async session({ session }) {
            return session;
        },
    },
    pages: {
        signIn: '/auth/signin',
    },
};
