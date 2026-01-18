import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import CloudBackup from '@/models/CloudBackup';

export async function POST(req) {
    try {
        await dbConnect();

        let body;
        try {
            body = await req.json();
        } catch (e) {
            return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
        }

        const { deviceId } = body;

        if (!deviceId) {
            return NextResponse.json({ error: 'Device ID is required' }, { status: 400 });
        }

        // Find the latest backup for this device
        const backup = await CloudBackup.findOne({ deviceId }).lean();

        if (!backup) {
            return NextResponse.json({
                success: false,
                message: 'No backup found for this device.'
            }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            collections: backup.collections,
            version: backup.version,
            timestamp: backup.updatedAt
        });

    } catch (error) {
        console.error('Restore API Error:', error);
        return NextResponse.json({
            success: false,
            error: 'Internal Server Error'
        }, { status: 500 });
    }
}
