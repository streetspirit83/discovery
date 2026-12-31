/** storage.js mit einem Speicher im Arbeitsspeicher, für Tests ohne Netlify. → { handler, blobs, call } */
import { register } from 'node:module';
export const blobs = new Map(); globalThis.__blobs = blobs;
const stub = `const B=globalThis.__blobs;let n=0;const E=new Map();
export const getStore=()=>({async get(k,o){if(globalThis.__failKey===k)throw new Error('kaputt');const t=B.get(k);return t==null?null:o?.type==='json'?JSON.parse(t):t},
async getWithMetadata(k,o){const t=B.get(k);if(t==null)return null;const e=E.get(t)??E.set(t,'e'+(++n)).get(t);return o?.etag===e?{data:null,etag:e}:{data:t,etag:e}},
async set(k,v){B.set(k,v)},async setJSON(k,v){B.set(k,JSON.stringify(v))}});`;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s,c,n){return s==='@netlify/blobs'?{url:'data:text/javascript,${encodeURIComponent(stub).replace(/'/g, '%27')}',shortCircuit:true}:n(s,c)}`)}`);
process.env.DISCOVERY_SECRET = 'x';
export const handler = (await import('../../netlify-backend/netlify/functions/storage.js')).default;
export const call = async (body) => { const w = process.stdout.write; process.stdout.write = () => true; try { return await (await handler(new Request('http://x/api/storage', { method: 'POST', headers: { 'x-discovery-secret': 'x' }, body: JSON.stringify(body) }))).json(); } finally { process.stdout.write = w; } };
