import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import crypto from 'crypto';
import { validateEmail, validatePhone, validateName } from '@/app/utils/validation';

// Helper for Trial Token Generation (Client verifies payload fields, not signature)
function generateTrialToken(deviceId) {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + 14); // 14-day trial
    const payload = Buffer.from(JSON.stringify({
        deviceId,
        plan: 'trial',
        expiresAt: expDate.toISOString(),
        exp: Math.floor(expDate.getTime() / 1000)
    })).toString('base64url');
    return `${header}.${payload}.trial_auto_sign`;
}

export async function POST(req) {
    try {
        await dbConnect();

        const body = await req.json();
        const { businessData } = body;

        // 1. Server-side Validation
        if (!businessData) {
            return NextResponse.json({ success: false, message: 'Business data is required' }, { status: 400 });
        }

        const email = businessData.email?.trim().toLowerCase();
        const phone = businessData.phone?.trim();
        const businessName = businessData.businessName?.trim();
        const ownerName = businessData.ownerName?.trim();
        const plan = businessData.plan;
        const restorePassword = businessData.restorePassword?.trim().toUpperCase();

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

        // 2. Check for Restoration (Smart Restore)
        // If an active license exists for this Exact business data, restore it.
        const License = (await import('@/models/License')).default;
        const Subscription = (await import('@/models/Subscription')).default; // Ensure model loaded

        // Find existing subscription by email/phone
        const existingSub = await Subscription.findOne({
            'businessData.email': email,
            'businessData.phone': phone
        }).select('+restorePassword'); // Need password for verification

        if (existingSub && (existingSub.status === 'ACTIVE' || existingSub.status === 'EXPIRED')) {
            let license = await License.findOne({
                boundDeviceId: existingSub.deviceId,
                status: 'active'
            }).sort({ createdAt: -1 });

            // Restoration Logic
            // If the user provided specific 'Restore' flags, allow lookup by only Email/Phone (Simplified)
            // OR if all data matches strictly (Security preference)
            const isExplicitRestore = businessName === 'Restore' && ownerName === 'Restore';

            // Verify Password match
            // REQUIRE password for explicit restores now
            if (isExplicitRestore) {
                if (!restorePassword || restorePassword.toUpperCase() !== existingSub.restorePassword?.toUpperCase()) {
                    return NextResponse.json({ success: false, message: 'Invalid Restore Password' }, { status: 401 });
                }
            }

            // If license is missing but subscription is active (e.g. Trial fallback or interrupted registration)
            // and it's a trial plan, we can auto-recreate the license during restore
            if (!license && existingSub.businessData.plan === 'trial' && existingSub.status === 'ACTIVE') {
                console.log('Restoring trial: Re-creating missing license...');
                const trialToken = generateTrialToken(existingSub.deviceId);
                license = await License.create({
                    licenseId: crypto.randomUUID(),
                    subscriptionId: existingSub._id,
                    linkedUser: existingSub.businessData.ownerName,
                    plan: 'trial',
                    expiryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
                    boundDeviceId: existingSub.deviceId,
                    status: 'active',
                    token: trialToken
                });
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
        const isTrial = plan === 'trial';

        try {
            const adminResponse = await fetch(`${ADMIN_PANEL_URL}/api/init`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ businessData, deviceId })
            });

            if (adminResponse.ok) {
                const adminResult = await adminResponse.json();

                // If trial and admin returned pending, override to active for immediate access
                if (isTrial && adminResult.data?.status === 'PENDING_APPROVAL') {
                    const trialToken = generateTrialToken(deviceId);
                    const newRestorePassword = Math.random().toString(36).substring(2, 10).toUpperCase();

                    // Update local record to ACTIVE
                    await Subscription.findOneAndUpdate(
                        { deviceId },
                        { status: 'ACTIVE', restorePassword: newRestorePassword },
                        { upsert: true, new: true }
                    );

                    await License.create({
                        licenseId: crypto.randomUUID(),
                        subscriptionId: (await Subscription.findOne({ deviceId }))._id,
                        linkedUser: ownerName,
                        plan: 'trial',
                        expiryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
                        boundDeviceId: deviceId,
                        status: 'active',
                        token: trialToken
                    });

                    return NextResponse.json({
                        ...adminResult,
                        data: { ...adminResult.data, status: 'ACTIVE' },
                        licenseToken: trialToken,
                        restored: false
                    });
                }

                return NextResponse.json(adminResult);
            }
        } catch (fetchError) {
            console.error('Failed to connect to Admin Panel:', fetchError);
        }

        // 6. Fallback: Create Local Subscription (ACTIVE if trial, else PENDING)
        const fallbackStatus = isTrial ? 'ACTIVE' : 'PENDING_APPROVAL';
        const generatedRestorePassword = isTrial ? Math.random().toString(36).substring(2, 10).toUpperCase() : undefined;

        const subscription = await Subscription.create({
            deviceId,
            businessData: {
                ...businessData,
                currency: 'EGP'
            },
            status: fallbackStatus,
            restorePassword: generatedRestorePassword
        });

        if (isTrial) {
            const trialToken = generateTrialToken(deviceId);
            await License.create({
                licenseId: crypto.randomUUID(),
                subscriptionId: subscription._id,
                linkedUser: ownerName,
                plan: 'trial',
                expiryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
                boundDeviceId: deviceId,
                status: 'active',
                token: trialToken
            });

            return NextResponse.json({
                success: true,
                data: subscription,
                licenseToken: trialToken,
                message: 'Trial auto-activated'
            }, { status: 201 });
        }

        return NextResponse.json({ success: true, data: subscription, message: 'Connected to local fallback' }, { status: 201 });

    } catch (error) {
        console.error('Initialization API Error:', error);
        return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
    }
}
