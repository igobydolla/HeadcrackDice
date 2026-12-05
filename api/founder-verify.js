const base='https://uagghuupsikaqqcgwqfz.supabase.co';
const key='sb_publishable_s6DvmyxwjKSxbWIA9KhrCg_YJRgE6k8';
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
try{
const auth=req.headers.authorization;
if(!auth?.startsWith('Bearer '))return res.status(401).json({error:'Sign in required'});
const u=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:auth}});
if(!u.ok)return res.status(401).json({error:'Sign in again'});
const user=await u.json(),id=req.body?.session_id;
if(typeof id!=='string'||!/^cs_live_[a-zA-Z0-9]+$/.test(id))return res.status(400).json({error:'Invalid session'});
if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.STRIPE_SECRET_KEY)return res.status(503).json({error:'Verification unavailable'});
const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(id)+'?expand[]=line_items',{headers:{Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY}});
const s=await r.json();
if(!r.ok||s.client_reference_id!==user.id||s.metadata?.user_id!==user.id||s.metadata?.entitlement!=='founder'||s.livemode!==true||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||s.amount_total!==199||s.currency!=='usd'||s.line_items?.data?.length!==1||s.line_items.data[0].price?.id!=='price_1UjPSkATO28Z5e1DbaAfBtuF'||s.line_items.data[0].quantity!==1)return res.status(409).json({error:'Payment not verified'});
const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
const f=await fetch(base+'/rest/v1/rpc/hc_fulfill_founder',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p_session:id,p_user:user.id,p_amount:199})});
if(!f.ok||await f.json()!==true)return res.status(409).json({error:'Ownership could not be confirmed; contact support'});
return res.json({founder:true});
}catch(e){return res.status(500).json({error:'Verification unavailable; retry'});}
};