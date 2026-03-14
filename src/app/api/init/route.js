import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import crypto from 'crypto';
import { validateEmail, validatePhone, validateName } from '@/app/utils/validation';

export async function POST(req) {
    try {
        await dbConnect();

        const body = await req.json();
        const { businessData } = body;

        // 1. Server-side Validation
        if (!businessData) {
            return NextResponse.json({ success: false, message: 'Business data is required' }, { status: 400 });
        }

        const { businessName, ownerName, email, phone, plan } = businessData;

        // Validate fields strictly on server side
        if (!validateName(businessName)) {
            return NextResponse.json({ success: false, message: 'Invalid Business Name' }, { status: 400 });
        }
        if (!validateName(ownerName)) {
            return NextResponse.json({ success: false, message: 'Invalid Owner Name' }, { status: 400 });
        }
        if (!validateEmail(email)) {
            return NextResponse.json({ success: false, message: 'Invalid Email Address' }, { status: 400 });
        }
        if (!validatePhone(phone)) {
            return NextResponse.json({ success: false, message: 'Invalid Phone Number' }, { status: 400 });
        }
        // if (!['monthly', 'yearly', 'trial'].includes(plan)) {
        //     return NextResponse.json({ success: false, message: 'Invalid Subscription Plan' }, { status: 400 });
        // }

        // 2. Check for Restoration (Smart Restore)
        // If an active license exists for this Exact business data, restore it.
        const License = (await import('@/models/License')).default;
        const Subscription = (await import('@/models/Subscription')).default; // Ensure model loaded

        // Find existing subscription by email/phone
        const existingSub = await Subscription.findOne({
            'businessData.email': email,
            'businessData.phone': phone
        }).select('+restorePassword'); // Need password for verification

        if (existingSub && existingSub.status === 'ACTIVE') {
            const license = await License.findOne({
                boundDeviceId: existingSub.deviceId,
                status: 'active'
            }).sort({ createdAt: -1 });

            const { restorePassword } = businessData;
            // Restoration Logic
            // If the user provided specific 'Restore' flags, allow lookup by only Email/Phone (Simplified)
            // OR if all data matches strictly (Security preference)
            const isExplicitRestore = businessName === 'Restore' && ownerName === 'Restore';

            // Verify Password match
            // REQUIRE password for explicit restores now
            if (isExplicitRestore) {
                if (!restorePassword || restorePassword !== existingSub.restorePassword) {
                    return NextResponse.json({ success: false, message: 'Invalid Restore Password' }, { status: 401 });
                }
            }

            if (license) {
                // If explicit restore, just check email/phone (already matched in findOne)
                // Else, check strict match
                if (isExplicitRestore || (existingSub.businessData.businessName === businessName && existingSub.businessData.ownerName === ownerName)) {
                    return NextResponse.json({
                        success: true,
                        data: existingSub,
                        restored: true,
                        licenseToken: license.token
                    }, { status: 200 });
                }
            }
        }

        // 3. Stop if this was an explicit restore attempt that failed
        if (businessName === 'Restore') {
            return NextResponse.json({ success: false, message: 'No active subscription found for this email/phone.' }, { status: 404 });
        }

        // 4. Generate Unique Device ID Server-Side
        const deviceId = crypto.randomUUID();

        // 5. Forward request to Admin Panel for centralized management
        const ADMIN_PANEL_URL = process.env.ADMIN_PANEL_URL || 'https://admin-panel-for-saa-s.vercel.app/';
        try {
            const adminResponse = await fetch(`${ADMIN_PANEL_URL}/api/init`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessData, deviceId })
            });

            if (adminResponse.ok) {
                const adminResult = await adminResponse.json();
                return NextResponse.json(adminResult);
            }
        } catch (fetchError) {
            console.error('Failed to connect to Admin Panel:', fetchError);
        }

        // 6. Fallback: Create Local Subscription (PENDING) if Admin Panel is down
        const subscription = await Subscription.create({
            deviceId,
            businessData: {
                ...businessData,
                currency: 'EGP'
            },
            status: 'PENDING_APPROVAL'
        });

        return NextResponse.json({ success: true, data: subscription, message: 'Connected to local fallback' }, { status: 201 });

    } catch (error) {
        console.error('Initialization API Error:', error);
        return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
    }
}
