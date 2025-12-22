import mongoose from 'mongoose';

const LicenseSchema = new mongoose.Schema({
    licenseId: {
        type: String,
        required: true,
        unique: true,
    },
    subscriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },
    linkedUser: {
        type: String,
        required: true,
    },
    plan: {
        type: String,
        required: true,
        enum: ['monthly', 'yearly', 'trial'],
    },
    startDate: {
        type: Date,
        required: true,
        default: Date.now,
    },
    expiryDate: {
        type: Date,
        required: true,
    },
    boundDeviceId: {
        type: String,
        required: true,
    },
    status: {
        type: String,
        default: 'active',
    },
    token: {
        type: String, // Store the generated JWT token
    }
}, { timestamps: true });

export default mongoose.models.License || mongoose.model('License', LicenseSchema);
