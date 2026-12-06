const crypto=require('node:crypto');
const base='https://uagghuupsikaqqcgwqfz.supabase.co';
module.exports=async(req,res)=>{
if(req.method!=='POST')return res.status(405).end();
try{
const secret=process.env.STRIPE_WEBHOOK_SECRET, stripe=process.env.STRIPE_SECRET_KEY, db=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!secret||!stripe||!db)return res.status(503).end();
const chunks=[];let size=0;
for await(const chunk of req){size+=chunk.length;if(size>1048576)return res.status(413).end();chunks.push(Buffer.from(chunk));}
const raw=Buffer.concat(chunks);
if(!raw.length)return res.status(400).json({error:'empty_raw_body'});
const sig=String(req.headers['stripe-signature']||'').split(',');
const t=sig.find(x=>x.startsWith('t='))?.slice(2);
if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return res.status(400).json({error:'invalid_signature_timestamp'});
const expected=crypto.createHmac('sha256',secret.trim()).update(t+'.').update(raw).digest();
if(!sig.some(x=>{const v=x.slice(3);return x.startsWith('v1=')&&/^[a-f0-9]{64}$/i.test(v)&&crypto.timingSafeEqual(expected,Buffer.from(v,'hex'));}))return res.status(400).json({error:'signature_mismatch'});
const event=JSON.parse(raw.toString('utf8'));
if(event.type!=='checkout.session.completed'||event.data?.object?.metadata?.entitlement!=='founder')return res.status(200).end();
const id=event.data.object.id;
if(!/^cs_live_[a-zA-Z0-9]+$/.test(id))return res.status(400).end();
const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(id)+'?expand[]=line_items',{headers:{Authorization:'Bearer '+stripe}});
if(!r.ok)return res.status(502).end();
const s=await r.json(),user=s.client_reference_id;
if(!/^[0-9a-f-]{36}$/i.test(user||'')||s.metadata?.user_id!==user||s.metadata?.entitlement!=='founder'||s.livemode!==true||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||s.amount_total!==199||s.currency!=='usd'||s.line_items?.data?.length!==1||s.line_items.data[0].price?.id!=='price_1UjPSkATO28Z5e1DbaAfBtuF'||s.line_items.data[0].quantity!==1)return res.status(409).end();
const f=await fetch(base+'/rest/v1/rpc/hc_fulfill_founder',{method:'POST',headers:{apikey:db,Authorization:'Bearer '+db,'Content-Type':'application/json'},body:JSON.stringify({p_session:id,p_user:user,p_amount:199})});
if(!f.ok||await f.json()!==true)return res.status(503).json({error:'database_fulfillment_failed'});
return res.status(200).json({received:true});
}catch(e){return res.status(500).end();}
};
module.exports.config={api:{bodyParser:false}};
