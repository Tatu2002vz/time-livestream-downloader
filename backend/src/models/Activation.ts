import { Schema, model, Types } from 'mongoose';


export interface IActivation {
_id: Types.ObjectId;
licenseId: Types.ObjectId; // ref License
deviceId: string; // hashed device id
appVersion: string;
createdAt: Date;
}


const ActivationSchema = new Schema<IActivation>({
licenseId: { type: Schema.Types.ObjectId, ref: 'License', index: true, required: true },
deviceId: { type: String, index: true, required: true },
appVersion: String,
}, { timestamps: { createdAt: true, updatedAt: false } });


export default model<IActivation>('Activation', ActivationSchema);