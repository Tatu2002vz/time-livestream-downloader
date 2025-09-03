export function generateKey(prefix = 'TIKTOK') {
const block = () => Math.random().toString(36).toUpperCase().slice(2, 6);
return `${prefix}-${block()}-${block()}-${block()}`;
}