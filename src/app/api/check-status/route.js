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

        // Check for active license bound to this device
        const license = await License.findOne({ boundDeviceId: deviceId }).lean();
        console.log('License found:', license ? license._id : 'None');

        if (license && license.status === 'active') {
            // Check if expired
            if (new Date(license.expiryDate) < new Date()) {
                console.log('License expired');
                await License.updateOne({ _id: license._id }, { status: 'expired' });
                return NextResponse.json({ status: 'expired' });
            }

            console.log('License active');

            // Debugging: Check why password might be missing
            const sub = await Subscription.findOne({ deviceId }).select('+restorePassword').lean();
            console.log('DEBUG CHECK-STATUS:', {
                deviceId,
                subFound: !!sub,
                restorePassword: sub?.restorePassword
            });

            return NextResponse.json({
                status: 'approved',
                licenseToken: license.token,
                restorePassword: sub?.restorePassword,
                serverTime: new Date().toISOString()
            });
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
