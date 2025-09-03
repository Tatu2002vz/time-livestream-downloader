// src/models/DeviceTrial.ts
import { Schema, model } from 'mongoose';


export interface IDeviceTrial {
deviceId: string; // hashed device id
startAt: Date;
endAt: Date; // startAt + 1 day
}


const DeviceTrialSchema = new Schema<IDeviceTrial>({
deviceId: { type: String, unique: true, index: true },
startAt: { type: Date, required: true },
endAt: { type: Date, required: true },
}, { timestamps: true });


export default model<IDeviceTrial>('DeviceTrial', DeviceTrialSchema);