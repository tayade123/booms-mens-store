const cfg=window.BOOMS_CONFIG||{};
const ready=cfg.SUPABASE_URL&&cfg.SUPABASE_PUBLISHABLE_KEY&&!cfg.SUPABASE_URL.includes("PASTE_")&&!cfg.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");
const sb=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY):null;
const $=id=>document.getElementById(id);
const say=t=>{const el=$("profileMessage")||$("authMessage");if(el)el.textContent=t;};
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>"₹"+Number(n||0).toLocaleString("en-IN");
function composeAddress(){
 const keys=["houseFlat","street","area","city","state","pincode"];
 return keys.map(id=>$(id)?.value.trim()||"").filter(Boolean).join(", ");
}
async function refresh(){
 if(!sb){say("Please complete config.js setup first.");return;}
 const {data:{session}}=await sb.auth.getSession();const user=session?.user;
 if($("profileLogin")){
  $("profileLogin").classList.toggle("hidden",!!user);$("profileContent").classList.toggle("hidden",!user);
  if(!user)return;
  $("profileEmail").textContent=user.email||"";
  const {data:p,error}=await sb.from("profiles").select("full_name,phone,address,house_flat,street,area,city,state,pincode").eq("id",user.id).maybeSingle();
  if(error){say("Could not load profile. Please check the profile database setup.");return;}
  $("profileName").value=p?.full_name||user.user_metadata?.full_name||"";
  $("profilePhone").value=p?.phone||"";
  $("houseFlat").value=p?.house_flat||"";
  $("street").value=p?.street||"";
  $("area").value=p?.area||"";
  $("city").value=p?.city||"";
  $("state").value=p?.state||"";
  $("pincode").value=p?.pincode||"";
  const {data:orders,error:orderError}=await sb.from("orders").select("id,total_amount,payment_status,order_status,created_at,order_items(product_name,product_image_url,sku,color,size,quantity,unit_price,products(product_images(image_url,sort_order)))").eq("customer_id",user.id).order("created_at",{ascending:false});
  $("profileOrders").innerHTML=orderError?'<p class="muted">Unable to load orders. Please try again later.</p>':(orders||[]).map(o=>`<article class="profileorder"><div class="profileorderhead"><b>Order #${safe(String(o.id).slice(0,8).toUpperCase())}</b><b>${money(o.total_amount)}</b></div><p class="muted">${new Date(o.created_at).toLocaleDateString("en-IN")} · ${safe(o.order_status)} · Payment: ${safe(o.payment_status)}</p><div class="profileorderitems">${(o.order_items||[]).map(i=>`<div class="profile-order-item">${(()=>{const photos=i.products?.product_images||[];const first=photos.slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0))[0];const url=i.product_image_url||first?.image_url||"";return url?`<img src="${safe(url)}" alt="${safe(i.product_name)}" onerror="this.style.display='none'">`:'<div class="order-image-placeholder">BOOMS</div>';})()}<div><b>${safe(i.product_name)}</b><small>SKU: ${safe(i.sku||"Older order")}</small><small>Size: ${safe(i.size||"-")} · Colour: ${safe(i.color||"Not recorded")}</small><small>Qty: ${i.quantity} · ${money(i.unit_price)} each</small></div></div>`).join("")}</div></article>`).join("")||'<p class="muted">No orders yet. Your orders will appear here after checkout.</p>';
 }
}
async function auth(signup){
 if(!sb){say("Complete config.js setup first.");return;}
 const email=$("authEmail").value.trim(),password=$("authPassword").value;
 if(!email||password.length<8){say("Enter a valid email and password with at least 8 characters.");return;}
 say("Please wait...");
 const r=signup?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
 if(r.error){say(r.error.message);return;}
 if(signup&&!r.data.session){say("Account created. Please confirm your email using the link sent to your inbox. Then log in; you will be taken to the home page.");return;}
 say(signup?"Account created successfully.":"Login successful.");
 location.href="index.html";
}
async function save(){
 if(!sb)return;
 const {data:{session}}=await sb.auth.getSession();
 if(!session){say("Please login again.");return;}
 const full_name=$("profileName").value.trim(),phone=$("profilePhone").value.trim();
 const house_flat=$("houseFlat").value.trim(),street=$("street").value.trim(),area=$("area").value.trim(),city=$("city").value.trim(),state=$("state").value.trim(),pincode=$("pincode").value.trim();
 if(!full_name){say("Please enter your full name.");return;}
 if(!/^\d{10}$/.test(phone)){say("Enter a valid 10-digit mobile number.");return;}
 if(!house_flat||!street||!area||!city||!state){say("Please fill all address fields.");return;}
 if(!/^\d{6}$/.test(pincode)){say("PIN code must contain exactly 6 digits.");return;}
 const address=[house_flat,street,area,city,state,pincode].join(", ");
 const {error}=await sb.from("profiles").update({full_name,phone,address,house_flat,street,area,city,state,pincode}).eq("id",session.user.id);
 say(error?error.message:"Your profile, mobile number and delivery address have been saved securely.");
}
document.addEventListener("DOMContentLoaded",async()=>{
 if($("year"))$("year").textContent=new Date().getFullYear();
 if($("signInBtn"))$("signInBtn").onclick=()=>auth(false);
 if($("signUpBtn"))$("signUpBtn").onclick=()=>auth(true);
 if($("saveProfileBtn"))$("saveProfileBtn").onclick=save;
 if($("signOutBtn"))$("signOutBtn").onclick=async()=>{if(sb)await sb.auth.signOut();location.href="index.html";};
 if($("pincode"))$("pincode").addEventListener("input",e=>e.target.value=e.target.value.replace(/\D/g,"").slice(0,6));
 if(sb){
  const {data:{session}}=await sb.auth.getSession();
  if(session&&$("authForms")){location.replace("index.html");return;}
  sb.auth.onAuthStateChange((event,session)=>{if(session&&$("authForms"))location.replace("index.html");else setTimeout(refresh,0);});
  refresh();
 }else say("Please add your Supabase URL and Publishable Key in config.js.");
});
