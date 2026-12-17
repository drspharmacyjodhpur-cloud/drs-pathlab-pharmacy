const J = {'content-type':'application/json; charset=utf-8','cache-control':'no-store'};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{...J,...headers}});
const fail=(e,s=400)=>json({ok:false,error:e},s);
const enc=new TextEncoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function pwHash(p,s){const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:210000,hash:'SHA-256'},k,256));}
const id=()=>crypto.randomUUID();
function cookie(req){return (req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('drs_session='))?.slice(12)||'';}
async function auth(req,env){const token=cookie(req);if(!token)return null;const th=await hash(token);return await env.DB.prepare("SELECT users.id, users.username, users.role FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>? LIMIT 1").bind(th,new Date().toISOString()).first();}
const sessionCookie=(v,max)=>`drs_session=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${max}`;
async function api(req,env){const u=new URL(req.url),p=u.pathname,m=req.method;
 try{
 if(p==='/api/health'&&m==='GET'){const r=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();return json({ok:true,service:'DRS Pharmacy API',database:'connected',tables:(r.results||[]).map(x=>x.name)});}
 if(p==='/api/setup'&&m==='POST'){
  if(!env.BOOTSTRAP_SECRET)return fail('BOOTSTRAP_SECRET Worker secret is not configured',503);
  const b=await req.json();if(b.bootstrapSecret!==env.BOOTSTRAP_SECRET)return fail('Invalid setup key',403);
  const n=await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();if(n.n>0)return fail('Admin already exists. Setup is closed.',409);
  const username=String(b.username||'').trim(),password=String(b.password||'');if(!/^[a-zA-Z0-9_.-]{4,40}$/.test(username)||password.length<12)return fail('Username 4-40 chars; password minimum 12 chars');
  const salt=id(),ph=await pwHash(password,salt);await env.DB.prepare('INSERT INTO users (id,username,password_hash,salt,role,created_at) VALUES (?,?,?,?,?,?)').bind(id(),username,ph,salt,'admin',new Date().toISOString()).run();return json({ok:true,message:'Admin created. Now login.'},201);
 }
 if(p==='/api/login'&&m==='POST'){
  const b=await req.json(),u=String(b.username||'').trim();const user=await env.DB.prepare('SELECT id,username,password_hash,salt,role FROM users WHERE username=? LIMIT 1').bind(u).first();if(!user)return fail('Invalid username or password',401);
  const test=await pwHash(String(b.password||''),user.salt);if(test!==user.password_hash)return fail('Invalid username or password',401);
  const token=id()+id(),th=await hash(token),created=new Date(),expires=new Date(created.getTime()+8*60*60*1000).toISOString();await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').bind(th,user.id,expires,created.toISOString()).run();return json({ok:true,user:{username:user.username,role:user.role}},200,{'set-cookie':sessionCookie(token,28800)});
 }
 if(p==='/api/logout'&&m==='POST'){const t=cookie(req);if(t)await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(t)).run();return json({ok:true},200,{'set-cookie':sessionCookie('',0)});}
 if(p==='/api/me'&&m==='GET'){const a=await auth(req,env);return a?json({ok:true,user:a}):fail('Login required',401);}
 if(p==='/api/catalog'&&m==='GET'){const q='%'+(u.searchParams.get('q')||'').trim().slice(0,80)+'%';const r=await env.DB.prepare("SELECT id,medicine_name,generic_name,brand_name,strength,dosage_form,pack_size,barcode,hsn,gst_rate FROM medicine_catalog WHERE is_active=1 AND (medicine_name LIKE ? OR generic_name LIKE ? OR brand_name LIKE ? OR barcode LIKE ?) ORDER BY medicine_name LIMIT 60").bind(q,q,q,q).all();return json({ok:true,items:r.results||[]});}
 if(p.startsWith('/api/')){const a=await auth(req,env);if(!a)return fail('Login required',401);
  if(p==='/api/medicines'&&m==='GET'){const q='%'+(u.searchParams.get('q')||'').trim().slice(0,80)+'%';const r=await env.DB.prepare("SELECT id,name,generic_name,manufacturer,batch_no,expiry,hsn,gst_rate,purchase_price,selling_price,quantity,reorder_level,barcode FROM medicines WHERE name LIKE ? OR generic_name LIKE ? OR barcode LIKE ? ORDER BY name LIMIT 200").bind(q,q,q).all();return json({ok:true,items:r.results||[]});}
  if(p==='/api/medicines'&&m==='POST'){const b=await req.json();const name=String(b.name||'').trim(),batch=String(b.batch_no||'').trim();const qty=Number(b.quantity),sell=Number(b.selling_price),buy=Number(b.purchase_price||0),gst=Number(b.gst_rate||0),reorder=Number(b.reorder_level||0);if(!name||!batch||!b.expiry||!Number.isFinite(qty)||qty<0||!Number.isFinite(sell)||sell<0||!Number.isFinite(buy)||buy<0||!Number.isFinite(gst)||gst<0||gst>100)return fail('Name, batch, expiry, valid quantity and prices are required');const mid=id(),ts=new Date().toISOString();await env.DB.prepare('INSERT INTO medicines (id,name,generic_name,manufacturer,batch_no,expiry,hsn,gst_rate,purchase_price,selling_price,quantity,reorder_level,barcode,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(mid,name,b.generic_name||'',b.manufacturer||'',batch,b.expiry,b.hsn||'',gst,buy,sell,qty,reorder,b.barcode||'',ts,ts).run();if(qty>0){await env.DB.prepare('INSERT INTO stock_movements (id,medicine_id,movement_type,batch_no,expiry_date,quantity,unit_cost,reference_type,reference_id,notes,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(id(),mid,'OPENING',batch,b.expiry,qty,buy,'OPENING',mid,'Opening stock entry',a.id,ts).run();}return json({ok:true,id:mid,message:'Medicine saved'},201);}
  if(p==='/api/stock/alerts'&&m==='GET'){const low=await env.DB.prepare('SELECT * FROM low_stock_alert LIMIT 200').all();const exp=await env.DB.prepare('SELECT * FROM expiry_alert LIMIT 200').all();return json({ok:true,low_stock:low.results||[],expiry:exp.results||[]});}
  if(p==='/api/stock/ledger'&&m==='GET'){const r=await env.DB.prepare('SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 200').all();return json({ok:true,items:r.results||[]});}
  return fail('API route not found',404);
 }
 return env.ASSETS.fetch(req);
 }catch(e){return fail('Server/database error: '+(e?.message||'unknown'),500)}
}
export default {async fetch(request,env){return api(request,env)}};
