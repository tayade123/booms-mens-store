const cfg = window.BOOMS_CONFIG || {};
const validConfig = cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY &&
  !cfg.SUPABASE_URL.includes("PASTE_") && !cfg.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");
const sb = validConfig ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY) : null;
let currentUser = null, isAdmin = false, cart = [], products = [];
const wishlist = new Set(JSON.parse(localStorage.getItem("boomsWishlist") || "[]"));

const $ = id => document.getElementById(id);
function orderItemImageMarkup(item){
  const photos=item.products?.product_images||[];
  const first=photos.slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0))[0];
  const url=item.product_image_url||first?.image_url||"";
  return url ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(item.product_name)}" onerror="this.style.display='none'">` : '<div class="order-image-placeholder">BOOMS</div>';
}
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const msg = (id, text) => { if ($(id)) $(id).textContent = text; };
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function configWarning(){ if(!sb) { $("productGrid").innerHTML = '<div class="panel">Supabase connection pending. Complete config.js setup to load your live products.</div>'; msg("authMessage","Please configure config.js first."); } }
async function refreshSession(){
  if(!sb) return;
  const {data:{session}} = await sb.auth.getSession();
  currentUser = session?.user || null; isAdmin = false;
  if(currentUser){
    const {data:profile} = await sb.from("profiles").select("full_name,phone,address,is_admin").eq("id",currentUser.id).maybeSingle();
    isAdmin = !!profile?.is_admin;
    if ($("authForms")) $("authForms").classList.add("hidden");
    if ($("signedIn")) $("signedIn").classList.remove("hidden");
    if ($("userEmail")) $("userEmail").textContent = currentUser.email || "";
    if ($("profileName")) $("profileName").value = profile?.full_name || currentUser.user_metadata?.full_name || "";
    if ($("profilePhone")) $("profilePhone").value = profile?.phone || "";
    if ($("deliveryAddress") && profile?.address) $("deliveryAddress").value = profile.address;
    if(isAdmin){$("adminNav").classList.remove("hidden");$("adminPanel").classList.remove("hidden");}
    if(isAdmin) await loadAdmin();
  } else {
    if ($("authForms")) $("authForms").classList.remove("hidden");
    if ($("signedIn")) $("signedIn").classList.add("hidden");
    $("adminPanel").classList.add("hidden"); $("adminNav").classList.add("hidden");
  }
}
async function loadProducts(){
  if(!sb) return;
  const {data,error}=await sb.from("products").select("id,name,description,price,discount_price,color,product_sizes(size,stock),product_images(image_url,sort_order)").eq("is_active",true).order("created_at",{ascending:false});
  if(error){$("productGrid").innerHTML='<p class="muted">Could not load products. Check Supabase setup.</p>';return;}
  products=data||[]; renderProducts(products);
}
function renderProducts(list){
  const q=(($("searchBox")?.value)||"").toLowerCase();
  const filtered=list.filter(p=>p.name.toLowerCase().includes(q));
  $("productGrid").innerHTML=filtered.length?filtered.map(p=>{
    const photos=(p.product_images||[]).sort((a,b)=>a.sort_order-b.sort_order);
    const image=photos[0]?.image_url || "";
    const sizes=(p.product_sizes||[]).filter(s=>s.stock>0);
    const price=p.discount_price && p.discount_price>0 && p.discount_price<p.price?p.discount_price:p.price;
    const liked=wishlist.has(String(p.id));
    const photoDots=photos.length>1?`<div class="product-thumbs" aria-label="Choose product photo">${photos.map((ph,i)=>`<button type="button" class="product-thumb ${i===0?"active":""}" title="Show photo ${i+1}" aria-label="Show photo ${i+1} of ${escapeHtml(p.name)}" aria-pressed="${i===0}" style="background-image:url(&quot;${escapeHtml(ph.image_url)}&quot;)" onclick="changeProductImage('${p.id}',${i},this)"></button>`).join("")}</div>`:'<span class="photo-note">BOOMS ESSENTIALS</span>';
    return `<article class="productcard">
      <div class="productvisual">
        <img id="product-image-${p.id}" src="${escapeHtml(image)}" alt="${escapeHtml(p.name)}" onerror="this.style.display='none'">
        ${photos.length>1?`<button class="gallery-arrow gallery-prev" type="button" aria-label="Previous photo" onclick="stepProductImage('${p.id}',-1)">‹</button><button class="gallery-arrow gallery-next" type="button" aria-label="Next photo" onclick="stepProductImage('${p.id}',1)">›</button>`:""}
        <button class="wishbtn ${liked?"is-liked":""}" type="button" aria-label="${liked?"Remove from wishlist":"Add to wishlist"}" aria-pressed="${liked}" onclick="toggleWishlist('${p.id}',this)">${liked?"♥":"♡"}</button>
      </div>
      <div class="productinfo">
        <p class="productcategory">MEN'S LIFESTYLE</p>
        <div class="product-title-row"><h3>${escapeHtml(p.name)}</h3></div>
        <div class="price-row"><div class="price">${money(price)} ${price<p.price?`<span class="oldprice">${money(p.price)}</span>`:""}</div></div>
        <div class="product-bottom">
          ${photoDots}
          <div class="product-buy">
            <select id="size-${p.id}" aria-label="Choose size"><option value="">Size</option>${sizes.map(s=>`<option value="${escapeHtml(s.size)}">${escapeHtml(s.size)}</option>`).join("")}</select>
            <button class="add-icon" ${sizes.length?"":"disabled"} aria-label="Add ${escapeHtml(p.name)} to cart" title="Add to cart" onclick="addToCart('${p.id}')">＋</button>
          </div>
        </div>
      </div>
    </article>`;
  }).join(""):'<p class="muted">No products available yet. Please check again soon.</p>';
}
window.changeProductImage=(productId,index,button)=>{
  const product=products.find(p=>String(p.id)===String(productId));
  if(!product)return;
  const photos=(product.product_images||[]).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
  const photo=photos[index];
  const main=document.getElementById("product-image-"+productId);
  if(!photo||!main)return;
  main.style.display="block";
  main.src=photo.image_url;
  const card=button?.closest(".productcard")||main.closest(".productcard");
  if(card){
    card.querySelectorAll(".product-thumb").forEach((thumb,i)=>{
      thumb.classList.toggle("active",i===index);
      thumb.setAttribute("aria-pressed",String(i===index));
    });
  }
};
window.stepProductImage=(productId,direction)=>{
  const product=products.find(p=>String(p.id)===String(productId));
  if(!product)return;
  const photos=(product.product_images||[]).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
  if(photos.length<2)return;
  const main=document.getElementById("product-image-"+productId);
  const current=Math.max(0,photos.findIndex(photo=>photo.image_url===main?.src));
  const next=(current+direction+photos.length)%photos.length;
  const card=main?.closest(".productcard");
  const buttons=card?.querySelectorAll(".product-thumb");
  if(buttons?.[next])window.changeProductImage(productId,next,buttons[next]);
  else if(main)main.src=photos[next].image_url;
};
window.toggleWishlist=(id,button)=>{
  const key=String(id);
  if(wishlist.has(key)) wishlist.delete(key); else wishlist.add(key);
  localStorage.setItem("boomsWishlist",JSON.stringify([...wishlist]));
  const liked=wishlist.has(key);
  button.classList.toggle("is-liked",liked);
  button.textContent=liked?"♥":"♡";
  button.setAttribute("aria-pressed",String(liked));
  button.setAttribute("aria-label",liked?"Remove from wishlist":"Add to wishlist");
};
window.addToCart = id => {
  const p=products.find(x=>x.id===id), size=$("size-"+id)?.value;
  if(!p||!size){alert("Please select a size.");return;}
  const stock=p.product_sizes.find(s=>s.size===size)?.stock||0;
  const item=cart.find(x=>x.id===id&&x.size===size);
  if((item?.qty||0)>=stock){alert("Available stock limit reached.");return;}
  const price=p.discount_price&&p.discount_price>0&&p.discount_price<p.price?p.discount_price:p.price;
  const photos=(p.product_images||[]).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
  const imageUrl=photos[0]?.image_url||"";
  const sku=`BMS-${String(p.id).replace(/[^a-zA-Z0-9]/g,"").slice(-8).toUpperCase()}`;
  if(item)item.qty++;else cart.push({id,size,qty:1,name:p.name,price,imageUrl,sku,color:p.color||"Not specified"});
  renderCart();
};
function renderCart(){
  $("cartCount").textContent=cart.reduce((a,b)=>a+b.qty,0);
  $("cartItems").innerHTML=cart.length?cart.map((x,i)=>`<div class="cartline"><span>${escapeHtml(x.name)} · ${escapeHtml(x.size)} × ${x.qty}</span><span>${money(x.price*x.qty)} <button onclick="removeCart(${i})">Remove</button></span></div>`).join(""):'<p class="muted">Your cart is empty.</p>';
  $("cartTotal").textContent=money(cart.reduce((a,b)=>a+b.price*b.qty,0));
}
window.removeCart=i=>{cart.splice(i,1);renderCart();};
function openCart(open){$("cartDrawer").classList.toggle("hidden",!open);$("scrim").classList.toggle("hidden",!open);}
async function signIn(signup){
  if(!sb)return configWarning();
  const email=$("authEmail").value.trim(),password=$("authPassword").value;
  if(!email||password.length<8){msg("authMessage","Enter email and a password of at least 8 characters.");return;}
  msg("authMessage","Please wait...");
  const result=signup?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
  if(result.error){msg("authMessage",result.error.message);return;}
  msg("authMessage",signup?"Account created. Check your email if confirmation is enabled.":"Login successful.");
  await refreshSession();
}
async function saveProfile(){
  if(!currentUser)return;
  const {error}=await sb.from("profiles").update({full_name:$("profileName").value.trim(),phone:$("profilePhone").value.trim()}).eq("id",currentUser.id);
  msg("authMessage",error?error.message:"Profile saved.");
}
async function placeOrder(whatsapp=false){
  if(!currentUser){msg("cartMessage","Please login before placing an order.");location.href="login.html";return;}
  if(!cart.length){msg("cartMessage","Your cart is empty.");return;}
  const address=$("deliveryAddress").value.trim();
  if(address.length<10){msg("cartMessage","Please enter your complete delivery address.");return;}
  const {data:profile}=await sb.from("profiles").select("full_name,phone,address").eq("id",currentUser.id).maybeSingle();
  if(!profile?.full_name||!profile?.phone){msg("cartMessage","Please save your name and mobile number in My Account first.");location.href="login.html";return;}
  const {error:addressSaveError}=await sb.from("profiles").update({address}).eq("id",currentUser.id);
  if(addressSaveError){msg("cartMessage","Could not save your delivery address: "+addressSaveError.message);return;}
  const total=cart.reduce((a,b)=>a+b.price*b.qty,0);
  const order={customer_id:currentUser.id,customer_name:profile.full_name,phone:profile.phone,address,total_amount:total,payment_method:whatsapp?"whatsapp":"online_pending",payment_status:"pending",order_status:"pending"};
  const {data:created,error}=await sb.from("orders").insert(order).select().single();
  if(error){msg("cartMessage",error.message);return;}
  const lines=cart.map(x=>({order_id:created.id,product_id:x.id,product_name:x.name,size:x.size,quantity:x.qty,unit_price:x.price,product_image_url:x.imageUrl||null,sku:x.sku||null,color:x.color||null}));
  const {error:itemError}=await sb.from("order_items").insert(lines);
  if(itemError){msg("cartMessage","Order created but items need admin review: "+itemError.message);return;}
  if(whatsapp){
    const number=(cfg.WHATSAPP_NUMBER||"").replace(/\D/g,"");
    const text=`BOOMS MEN'S Order\nOrder ID: ${created.id}\n${cart.map(x=>`${x.name} | Size ${x.size} | Qty ${x.qty} | ${money(x.price*x.qty)}`).join("\n")}\nTotal: ${money(total)}\nName: ${profile.full_name}\nPhone: ${profile.phone}\nAddress: ${address}`;
    if(number && !number.includes("XXXXXXXXXX")) window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`,"_blank");
    else msg("cartMessage","Order saved. Add your WhatsApp number in config.js to open WhatsApp.");
  } else msg("cartMessage","Order saved! Online payment is not enabled yet; payment is pending.");
  cart=[];renderCart();await loadProducts();
}
async function loadAdmin(){
  const {data:ps}=await sb.from("products").select("id,name,price,is_active").order("created_at",{ascending:false});
  $("adminProducts").innerHTML=(ps||[]).map(p=>`<div class="adminrow"><b>${escapeHtml(p.name)}</b> · ${money(p.price)} · ${p.is_active?"Active":"Hidden"}<br><button class="outlinebtn" onclick="editProduct('${p.id}')">Edit</button><button class="outlinebtn" onclick="deleteProduct('${p.id}')">Delete</button></div>`).join("")||'<p class="muted">No products added yet.</p>';
  const {data:orders,error:ordersError}=await sb.from("orders").select("id,customer_name,phone,address,total_amount,payment_status,order_status,created_at,order_items(product_name,product_image_url,sku,color,size,quantity,unit_price,products(product_images(image_url,sort_order)))").order("created_at",{ascending:false});
  $("allOrders").innerHTML=ordersError?`<p class="muted">Could not load orders: ${escapeHtml(ordersError.message)}. Run order-item-details.sql in Supabase first.</p>`:(orders||[]).map(o=>`<div class="orderrow"><b>Order ${o.id.slice(0,8)} · ${money(o.total_amount)}</b><br>${escapeHtml(o.customer_name)} · ${escapeHtml(o.phone)}<br>${escapeHtml(o.address)}<div class="admin-order-items">${(o.order_items||[]).map(i=>`<div class="admin-order-item">${orderItemImageMarkup(i)}<div><b>${escapeHtml(i.product_name)}</b><small>SKU: ${escapeHtml(i.sku||"Legacy order / unavailable")}</small><small>Size: ${escapeHtml(i.size||"-")} · Colour: ${escapeHtml(i.color||"Not recorded")}</small><small>Qty: ${i.quantity} · Unit price: ${money(i.unit_price)} · Line total: ${money(Number(i.unit_price||0)*Number(i.quantity||0))}</small></div></div>`).join("")||'<p class="muted">No item details found.</p>'}</div><br>Payment: ${escapeHtml(o.payment_status)}<br><select id="status-${o.id}"><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="packed">Packed</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select> <button class="outlinebtn" onclick="updateOrder('${o.id}')">Update status</button></div>`).join("")||'<p class="muted">No orders yet.</p>';
  (orders||[]).forEach(o=>{const s=$("status-"+o.id);if(s)s.value=o.order_status;});
}
window.updateOrder=async id=>{const status=$("status-"+id).value;const {error}=await sb.from("orders").update({order_status:status}).eq("id",id);msg("adminMessage",error?error.message:"Order status updated.");await loadAdmin();};
window.editProduct=async id=>{
  const {data:p}=await sb.from("products").select("*,product_sizes(size,stock)").eq("id",id).single();if(!p)return;
  $("editProductId").value=p.id;$("productName").value=p.name;$("productDescription").value=p.description||"";$("productColor").value=p.color||"";$("productPrice").value=p.price;$("productDiscount").value=p.discount_price||"";
  ["S","M","L","XL","XXL"].forEach(z=>{const s=p.product_sizes.find(x=>x.size===z);$("stock"+z).value=s?.stock||0;});
  $("productFormTitle").textContent="Edit T-shirt";window.scrollTo({top:$("adminPanel").offsetTop,behavior:"smooth"});
};
window.deleteProduct=async id=>{if(!confirm("Delete this product?"))return;const {error}=await sb.from("products").delete().eq("id",id);msg("adminMessage",error?error.message:"Product deleted.");await loadAdmin();await loadProducts();};
async function saveProduct(){
  if(!isAdmin){msg("adminMessage","Admin access required.");return;}
  const id=$("editProductId").value,name=$("productName").value.trim(),price=Number($("productPrice").value),discount=$("productDiscount").value?Number($("productDiscount").value):null;
  if(!name||price<=0){msg("adminMessage","Enter product name and a valid price.");return;}
  if(discount!==null&&(discount<=0||discount>=price)){msg("adminMessage","Discounted price must be greater than 0 and less than regular price.");return;}
  const payload={name,description:$("productDescription").value.trim(),color:$("productColor").value.trim()||null,price,discount_price:discount};
  let result=id?await sb.from("products").update(payload).eq("id",id).select().single():await sb.from("products").insert(payload).select().single();
  if(result.error){msg("adminMessage",result.error.message);return;}
  const product=result.data;
  for(const size of ["S","M","L","XL","XXL"]){
    const stock=Math.max(0,Number($("stock"+size).value)||0);
    const {error}=await sb.from("product_sizes").upsert({product_id:product.id,size,stock},{onConflict:"product_id,size"});
    if(error){msg("adminMessage",error.message);return;}
  }
  const photos=[...$("productPhotos").files];
  for(let i=0;i<photos.length;i++){
    const file=photos[i];if(!file.type.startsWith("image/"))continue;
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
    const path=`${product.id}/${Date.now()}-${i}-${safe}`;
    const {error:uploadError}=await sb.storage.from("tshirt-photos").upload(path,file,{upsert:false});
    if(uploadError){msg("adminMessage","Product saved, photo upload error: "+uploadError.message);continue;}
    const {data:urlData}=sb.storage.from("tshirt-photos").getPublicUrl(path);
    const {error:imageError}=await sb.from("product_images").insert({product_id:product.id,image_url:urlData.publicUrl,sort_order:i});
    if(imageError)msg("adminMessage",imageError.message);
  }
  msg("adminMessage","Product saved successfully.");
  resetProductForm();await loadAdmin();await loadProducts();
}
function resetProductForm(){["editProductId","productName","productDescription","productColor","productPrice","productDiscount"].forEach(id=>$(id).value="");$("productPhotos").value="";["S","M","L","XL","XXL"].forEach(z=>$("stock"+z).value=0);$("productFormTitle").textContent="Add a T-shirt";}
function init(){
  if ($("year")) $("year").textContent=new Date().getFullYear();
  if ($("searchBox")) $("searchBox").addEventListener("input",()=>renderProducts(products));
  if ($("cartToggle")) $("cartToggle").onclick=()=>openCart(true);
  if ($("closeCart")) $("closeCart").onclick=()=>openCart(false);
  if ($("scrim")) $("scrim").onclick=()=>openCart(false);
  if ($("placeOrderBtn")) $("placeOrderBtn").onclick=()=>placeOrder(false);
  if ($("whatsappOrderBtn")) $("whatsappOrderBtn").onclick=()=>placeOrder(true);
  if ($("saveProductBtn")) $("saveProductBtn").onclick=saveProduct;
  if ($("resetProductBtn")) $("resetProductBtn").onclick=resetProductForm;
  if ($("adminNav")) $("adminNav").onclick=()=>location.hash="#adminPanel";
  if(!sb){configWarning();return;}
  sb.auth.onAuthStateChange(()=>setTimeout(refreshSession,0));
  refreshSession();
  if ($("productGrid")) loadProducts();
}
document.addEventListener("DOMContentLoaded",init);
