const base='https://uagghuupsikaqqcgwqfz.supabase.co';
const key='sb_publishable_s6DvmyxwjKSxbWIA9KhrCg_YJRgE6k8';
const origin='https://headcrack-hcrac.vercel.app';
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
try{
const auth=req.headers.authorization;
if(!auth||!auth.startsWith('Bearer '))return res.status(401).json({error:'Sign in required'});
const headers={apikey:key,Authorization:auth};
const u=await fetch(base+'/auth/v1/user',{headers});
if(!u.ok)return res.status(401).json({error:'Sign in again'});
const user=await u.json();
const p=await fetch(base+'/rest/v1/hc_profiles?id=eq.'+encodeURIComponent(user.id)+'&select=founder',{headers});
const rows=await p.json();
if(!p.ok||!Array.isArray(rows)||rows.length!==1)return res.status(409).json({error:'Player profile required'});
if(rows[0].founder)return res.status(409).json({error:'You already own Founder'});
if(!process.env.STRIPE_SECRET_KEY||!process.env.FOUNDER_FULFILLMENT_READY)return res.status(503).json({error:'Checkout not available yet'});
const body=new URLSearchParams({mode:'payment','line_items[0][price]':'price_1UjPSkATO28Z5e1DbaAfBtuF','line_items[0][quantity]':'1','discounts[0][coupon]':'hPDkfd03',client_reference_id:user.id,'metadata[user_id]':user.id,'metadata[entitlement]':'founder',success_url:origin+'/?founder_session={CHECKOUT_SESSION_ID}',cancel_url:origin+'/?founder_cancel=1','payment_method_types[0]':'card'});
const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded'},body});
const session=await r.json();
if(!r.ok||!session.url)return res.status(502).json({error:'Unable to start checkout'});
return res.json({url:session.url});
}catch(e){return res.status(500).json({error:'Checkout unavailable'});}
};