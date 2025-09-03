import 'dotenv/config';

export const ENV = {
MONGO_URI: process.env.MONGO_URI!,
PORT: Number(process.env.PORT || 8080),
JWT_SECRET: process.env.JWT_SECRET!,
ADMIN_TOKEN: process.env.ADMIN_TOKEN!, // simple header auth for admin
CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
};

