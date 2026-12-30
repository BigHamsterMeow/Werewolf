// 狼人殺伺服器：所有動作都在這裡判定，身份不會離開伺服器。
import { handle } from './engine.js';
const base = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rpc = async (fn: string, body: unknown) => { const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`${fn} ${r.status} ${await r.text()}`); return r.json() };
const store = { load: (c: string) => rpc('ww_load', { c }), who: (t: string) => rpc('ww_who', { t }), save: (c: string, old: number, s: unknown, vs: unknown) => rpc('ww_save', { c, old, s, vs }) };
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', 'content-type': 'application/json' };
Deno.serve(async (q: Request) => {
  if (q.method === 'OPTIONS') return new Response('ok', { headers: H });
  try { const t = await q.text(); if (t.length > 4000) throw new Error('too long'); return new Response(JSON.stringify(await handle(JSON.parse(t), store)), { headers: H }) }
  catch (e) { console.error(e); return new Response(JSON.stringify({ err: '伺服器出了問題，請再試一次。' }), { status: 500, headers: H }) }
});
