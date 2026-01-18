import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import License from '@/models/License';
import Subscription from '@/models/Subscription';

export async function POST(req) {
    try {
        console.log('Connect to DB...');
        await dbConnect();

        let body;
        try {
            body = await req.json();
        } catch (e) {
            console.error('Error parsing JSON:', e);
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }

        const { deviceId } = body;
        console.log('Checking status for device:', deviceId);

        if (!deviceId) {
            return NextResponse.json({ error: 'Device ID is required' }, { status: 400 });
        }

        // Check for active license bound to this device (Get the Latest one)
        console.log(`[CheckStatus] Searching for LATEST license with boundDeviceId: "${deviceId}"`);
        const license = await License.findOne({ boundDeviceId: deviceId })
            .sort({ createdAt: -1 })
            .lean();

        if (license) {
            console.log(`[CheckStatus] License found:`, {
                id: license._id,
                status: license.status,
                expiry: license.expiryDate
            });

            if (license.status === 'active') { // Ensure case matches
                const expiry = new Date(license.expiryDate);
                const now = new Date();

                if (expiry < now) {
                    console.log('[CheckStatus] License found but expired');
                    await License.updateOne({ _id: license._id }, { status: 'expired' });
                    return NextResponse.json({ status: 'expired' });
                }

                console.log('[CheckStatus] License is VALID. Approving.');

                const sub = await Subscription.findOne({ deviceId }).select('+restorePassword').lean();

                return NextResponse.json({
                    status: 'approved',
                    licenseToken: license.token,
                    restorePassword: sub?.restorePassword,
                    serverTime: new Date().toISOString()
                });
            } else {
                console.log(`[CheckStatus] License found but status is "${license.status}" (expected "active")`);
            }
        } else {
            console.log('[CheckStatus] No license document found for this deviceId.');
        }

        // If no active license, check subscription status
        const subscription = await Subscription.findOne({ deviceId }).lean();
        console.log('Subscription found:', subscription ? subscription._id : 'None', subscription?.status);

        if (subscription) {
            if (subscription.status === 'REJECTED') {
                return NextResponse.json({ status: 'rejected' });
            }
        }

        return NextResponse.json({ status: 'pending' });

    } catch (error) {
        console.error('Status Check API Fatal Error:', error);
        return NextResponse.json({
            error: 'Internal Server Error',
            details: error.message
        }, { status: 500 });
    }
}
