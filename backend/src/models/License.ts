import { Schema, model, Types } from 'mongoose';


export type LicenseType = 'trial' | 'monthly';


export interface ILicense {
_id: Types.ObjectId;
key: string; // e.g., TIKTOK-XXXX-XXXX-XXXX (uppercase)
type: LicenseType; // 'monthly' only for paid keys (trials use DeviceTrial)
durationDays: number; // e.g., 30
maxActivations: number; // e.g., 1 (or more if you want multi-device)
status: 'active' | 'revoked';
issuedTo?: string; // optional note
notes?: string; // optional
createdAt: Date;
updatedAt: Date;
startAt?: Date; // set on first activation
endAt?: Date; // startAt + duration
}


const LicenseSchema = new Schema<ILicense>({
key: { type: String, unique: true, index: true, required: true },
type: { type: String, enum: ['trial', 'monthly'], required: true },
durationDays: { type: Number, default: 30 },
maxActivations: { type: Number, default: 1 },
status: { type: String, enum: ['active', 'revoked'], default: 'active' },
issuedTo: String,
notes: String,
startAt: Date,
endAt: Date,
}, { timestamps: true });


export default model<ILicense>('License', LicenseSchema);