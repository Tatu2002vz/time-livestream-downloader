import jwt from 'jsonwebtoken';
import { ENV } from '../env';


export function signLicenseToken(payload: object, expiresInSeconds: number) {
return jwt.sign(payload, ENV.JWT_SECRET, { algorithm: 'HS256', expiresIn: expiresInSeconds });
}


export function verifyLicenseToken<T>(token: string): T {
return jwt.verify(token, ENV.JWT_SECRET) as T;
}