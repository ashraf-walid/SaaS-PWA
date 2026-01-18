import mongoose from 'mongoose';

const CloudBackupSchema = new mongoose.Schema({
    deviceId: {
        type: String,
        required: true,
        unique: true
    },
    version: {
        type: String,
        default: '1.0'
    },
    collections: {
        type: mongoose.Schema.Types.Mixed, // Stores unstructured JSON data (Items, Sales, Customers...)
        default: {}
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

export default mongoose.models.CloudBackup || mongoose.model('CloudBackup', CloudBackupSchema);
