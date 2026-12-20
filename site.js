'use strict';
// ===================== СКИДКИ НА НАБОРЫ =====================
// Скидка зависит ТОЛЬКО от количества отливантов в наборе (2/3/4/5)
// и одинакова для любого объёма (3, 5 и 10 мл).
// Меняйте проценты ниже — они применятся на ВСЕХ страницах сайта:
// на страницах наборов и в корзине, где бы она ни открывалась.
const SET_DISCOUNTS = { 2: 10, 3: 10, 4: 10, 5: 10 }; // <<< размер набора → скидка в процентах

// ===================== TELEGRAM-ЗАКАЗ =====================
// Имя бота из @BotFather без @. Впишите своё — кнопка "Оформить в Telegram"
// откроет бота со ссылкой, в которой зашита вся корзина.
// ВАЖНО: порядок ароматов в data.js менять нельзя — в ссылку зашиты индексы.
// Новые ароматы добавляйте только в конец списка data.js.
const BOT_USERNAME = 'NickPerfBot';

const by = (selector, scope=document) => scope.querySelector(selector);
const all = (selector, scope=document) => [...scope.querySelectorAll(selector)];
const cash = n => `${Number(n).toFixed(0)} BYN`;
const findPerfume = id => PERFUMES.find(p => p.id === id);
const findAcc = id => ACCESSORIES.find(a => a.id === id);
const isAccItem = item => !!(item && item.acc && findAcc(item.id));
const safe = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- Логика наборов ----------
const isSetItem = item => !!(item && item.set && item.set.gid && Number.isInteger(item.set.count));
// Скидка действует, только если набор полный: столько позиций, сколько заявлено.
// Размер скидки берётся из лестницы SET_DISCOUNTS по количеству отливантов.
const setDiscountOf = (cart, item) => {
  if (!isSetItem(item)) return 0;
  const peers = cart.filter(x => isSetItem(x) && x.set.gid === item.set.gid);
  return peers.length >= item.set.count ? (SET_DISCOUNTS[item.set.count] || 0) : 0;
};
const fullPriceOf = item => isAccItem(item) ? findAcc(item.id).price * item.qty : findPerfume(item.id).prices[item.size] * item.qty;
const finalPriceOf = (cart, item) => {
  const disc = setDiscountOf(cart, item);
  const full = fullPriceOf(item);
  return disc ? Math.round(full * (100 - disc) / 100) : full;
};

// Код заказа для ссылки на бота: индекс аромата в PERFUMES, объём, количество,
// а для наборов — номер группы и заявленный размер набора. Telegram разрешает
// максимум 64 символа в параметре start — более длинные корзины уходят запасным
// путём: текст заказа копируется, и его отправляют боту сообщением.
function buildTgPayload(cart) {
  if (cart.some(isAccItem)) return null; // аксессуары не зашиваются в ссылку — уходят текстом
  const gmap = {}; let g = 0;
  return cart.map(item => {
    const idx = PERFUMES.findIndex(p => p.id === item.id);
    if (idx < 0) return null;
    const fields = [idx, item.size, item.qty];
    if (isSetItem(item)) {
      if (!(item.set.gid in gmap)) gmap[item.set.gid] = g++;
      fields.push(gmap[item.set.gid], item.set.count);
    }
    return fields.join('-');
  }).join('_');
}

// Стили для позиций наборов в корзине — работают на всех страницах
(function () {
  const st = document.createElement('style');
  st.textContent = '.cart-set-meta{font-size:13px;color:#6b655d;margin-top:2px}.cart-set-meta.cancelled{color:#8b1d2c}.cart-old{text-decoration:line-through;color:#9a938a;margin-right:8px}'
    +'.carousel{position:relative;aspect-ratio:1/1;border-radius:18px;overflow:hidden;background:#ece7df}'
    +'.carousel-slide{position:absolute;inset:0;opacity:0;transition:opacity .6s ease}'
    +'.carousel-slide.active{opacity:1}'
    +'.carousel-slide img{width:100%;height:100%;object-fit:cover;display:block}'
    +'.carousel-dots{position:absolute;bottom:12px;left:0;right:0;display:flex;justify-content:center;gap:8px;z-index:2}'
    +'.carousel-dot{width:9px;height:9px;border-radius:50%;border:none;background:rgba(255,255,255,.55);padding:0;cursor:pointer;transition:background .3s,transform .3s}'
    +'.carousel-dot.active{background:#fff;transform:scale(1.15)}'
    +'.acc-desc{font-size:14px;color:#6b655d;margin:6px 0 10px;line-height:1.45}'
    +'.acc-add{border:1px solid #1d1a16;background:transparent;border-radius:999px;padding:7px 16px;font-size:13px;cursor:pointer;transition:background .2s,color .2s;white-space:nowrap}'
    +'.acc-add:hover{background:#1d1a16;color:#fff}'
    +'.card .acc-desc{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}';
  document.head.appendChild(st);
})();

function vial(perfume) {
  return `<img class="vial-photo" src="photos/${perfume.id}.jpg" alt="${safe(perfume.name)}">`;
}

function tile(p) {
  const href = `product.html?id=${encodeURIComponent(p.id)}`;
  const vol = Math.min(...Object.keys(p.prices).map(Number));
  return `<article class="card"><a href="${href}" aria-label="Карточка ${safe(p.name)}"><div class="product-art" style="--tone:${p.color}55">${p.mark?`<span class="product-mark">${safe(p.mark)}</span>`:''}${p.soldOut?'<span class="stock-badge">Нет в наличии</span>':''}${vial(p)}</div></a><div class="card-body"><span class="brand">${safe(p.brand)}</span><a class="name" href="${href}">${safe(p.name)}</a><div class="card-bottom"><span>от ${cash(p.prices[vol])} · ${vol} мл</span><a class="circle-link" href="${href}" aria-label="Подробнее о ${safe(p.name)}">↗</a></div></div></article>`;
}

function getCart(){try {const c=JSON.parse(localStorage.getItem('noir-scent-cart')||'[]');return Array.isArray(c)?c.filter(x=>isAccItem(x)?(Number.isInteger(x.qty)&&x.qty>0):(findPerfume(x.id)&&findPerfume(x.id).prices[x.size]&&Number.isInteger(x.qty)&&x.qty>0)):[]}catch{return[]}}
function saveCart(cart){try{localStorage.setItem('noir-scent-cart',JSON.stringify(cart))}catch{} renderCart()}

function setDrawer(open){by('#cartDrawer').classList.toggle('open',open);by('#cartOverlay').classList.toggle('open',open);by('#cartDrawer').setAttribute('aria-hidden',String(!open));document.body.style.overflow=open?'hidden':'';if(open)by('#closeCart').focus()}

function renderCart(){
  const cart=getCart();
  by('#cartCounter').textContent=cart.reduce((a,b)=>a+b.qty,0);
  by('#cartContents').innerHTML=cart.length?cart.map((item,index)=>{
    const p=findPerfume(item.id)||findAcc(item.id);
    const isSet=isSetItem(item);
    const full=fullPriceOf(item);
    const disc=setDiscountOf(cart,item);
    const fin=finalPriceOf(cart,item);
    const meta=isSet
      ? (disc ? `${item.size} мл · набор из ${item.set.count} · скидка ${disc}%`
              : `${item.size} мл · набор из ${item.set.count} · <span class="cancelled">скидка набора отменена</span>`)
      : isAccItem(item)?'аксессуар':`${item.size} мл`;
    const controls=isSet
      ? `<button class="remove" data-index="${index}" data-remove="true">Удалить</button>`
      : `<button data-index="${index}" data-change="-1" aria-label="Уменьшить">−</button><span>${item.qty}</span><button data-index="${index}" data-change="1" aria-label="Увеличить">+</button><button class="remove" data-index="${index}" data-remove="true">Удалить</button>`;
    const price=disc?`<span class="cart-old">${cash(full)}</span>${cash(fin)}`:cash(full);
    return `<div class="cart-row"><div class="cart-chip" style="--tone:${p.color}55">${vial(p)}</div><div class="cart-info"><div class="cart-name">${safe(p.name)}</div><div class="cart-set-meta${isSet&&!disc?' cancelled':''}">${meta}</div><p>${price}</p><div class="quantity">${controls}</div></div></div>`;
  }).join(''):'<p class="subtext">В корзине пока пусто. Выберите аромат в каталоге.</p>';
  const total=cart.reduce((sum,item)=>sum+finalPriceOf(cart,item),0);
  by('#cartTotal').textContent=cash(total);
  by('#copyOrder').disabled=!cart.length;
  const tgOrderBtn=by('#tgOrder');
  if(tgOrderBtn) tgOrderBtn.disabled=!cart.length;
}

function initCommon(){
  by('#openCart').addEventListener('click',()=>setDrawer(true));
  by('#closeCart').addEventListener('click',()=>setDrawer(false));
  by('#cartOverlay').addEventListener('click',()=>setDrawer(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setDrawer(false)});
  by('#menuToggle').addEventListener('click',()=>{const state=by('#mainNav').classList.toggle('open');by('#menuToggle').setAttribute('aria-expanded',String(state))});
  by('#cartContents').addEventListener('click',e=>{
    const b=e.target.closest('[data-index]');
    if(!b)return;
    const cart=getCart(),i=Number(b.dataset.index);
    if(!cart[i])return;
    if(b.dataset.remove){cart.splice(i,1)}
    else{cart[i].qty+=Number(b.dataset.change);if(cart[i].qty<=0)cart.splice(i,1)}
    saveCart(cart);
  });
  by('#copyOrder').addEventListener('click',async()=>{
    const cart=getCart();
    if(!cart.length)return;
    const text='Заказ:\n'+cart.map(item=>{
      const p=findPerfume(item.id)||findAcc(item.id);
      const disc=setDiscountOf(cart,item);
      const note=isAccItem(item)?'':(isSetItem(item)
        ? (disc?` (набор из ${item.set.count}, скидка ${disc}%)`:' (набор, скидка отменена)')
        : '');
      const sizeNote=isAccItem(item)?'':`, ${item.size} мл`;
      return `${(p.brand?p.brand+' ':'')}${p.name}${sizeNote} × ${item.qty}${note} = ${cash(finalPriceOf(cart,item))}`;
    }).join('\n')+`\nИтого: ${by('#cartTotal').textContent}`;
    try{await navigator.clipboard.writeText(text);by('#copyOrder').textContent='Заказ скопирован ✓'}
    catch{by('#copyOrder').textContent='Не удалось скопировать'}
    setTimeout(()=>by('#copyOrder').textContent='Скопировать заказ ↗',2400);
  });
  // Кнопка "Оформить в Telegram": создаётся рядом с "Скопировать заказ",
  // наследует его стиль и открывает бота со ссылкой-заказом.
  const copyBtn=by('#copyOrder');
  if(copyBtn){
    const tgBtn=copyBtn.cloneNode(false);
    tgBtn.id='tgOrder';
    tgBtn.textContent='Оформить в Telegram ↗';
    tgBtn.addEventListener('click',()=>{
      const cart=getCart();
      if(!cart.length)return;
      const payload=buildTgPayload(cart);
      if(payload&&payload.length<=64){
        window.open(`https://t.me/${BOT_USERNAME}?start=${payload}`,'_blank');
        return;
      }
      copyBtn.click();
      alert(cart.some(isAccItem)?'В корзине есть аксессуары — в ссылку их не зашьёшь. Текст заказа скопирован: откройте бота и отправьте его сообщением.':'Заказ слишком длинный для ссылки — он скопирован в буфер обмена. Откройте бота и отправьте его сообщением.');
      window.open(`https://t.me/${BOT_USERNAME}`,'_blank');
    });
    copyBtn.after(tgBtn);
  }
  renderCart();
}

function initHome(){const target=by('#featured');if(target)target.innerHTML=PERFUMES.slice(0,3).map(tile).join('')}

function initCatalog(){const target=by('#catalogGrid');if(!target)return;let family='Все';const families=['Все',...new Set(PERFUMES.map(p=>p.family))];by('#categoryFilters').innerHTML=families.map(f=>`<button type="button" class="filter ${f==='Все'?'active':''}" data-family="${safe(f)}">${safe(f)}</button>`).join('');
  function draw(){const q=by('#catalogSearch').value.toLocaleLowerCase('ru').trim();const sort=by('#catalogSort').value;const priceOf=p=>Math.min(...Object.values(p.prices));const list=PERFUMES.filter(p=>(family==='Все'||p.family===family)&&[p.brand,p.name,p.family,p.id,...p.notes].join(' ').toLocaleLowerCase('ru').includes(q));if(sort==='cheap')list.sort((a,b)=>priceOf(a)-priceOf(b));if(sort==='expensive')list.sort((a,b)=>priceOf(b)-priceOf(a));if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));target.innerHTML=list.length?list.map(tile).join(''):'<p class="empty">Ничего не найдено. Попробуйте другой запрос.</p>';by('#resultCount').textContent=`Найдено ароматов: ${list.length}`}
  by('#categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-family]');if(!b)return;family=b.dataset.family;all('.filter',by('#categoryFilters')).forEach(el=>el.classList.toggle('active',el===b));draw()});by('#catalogSearch').addEventListener('input',draw);by('#catalogSort').addEventListener('change',draw);draw();
}

function initDetail(){const target=by('#productLayout');if(!target)return;const id=new URLSearchParams(location.search).get('id');const acc=id?findAcc(id):null;if(acc){renderAccDetail(target,acc);return}const p=id?findPerfume(id):PERFUMES[0];if(!p){target.innerHTML='<p>Такого аромата нет. <a href="catalog.html">Вернуться в каталог</a>.</p>';return}document.title=`${p.name} | NICK PERFUMERY`;by('#crumbName').textContent=p.name;const sizes=Object.keys(p.prices).map(Number).sort((a,b)=>a-b);let size=String(sizes[0]);target.innerHTML=`<div class="product-hero" style="--tone:${p.color}55">${vial(p)}</div><div class="product-details"><span class="eyebrow">${safe(p.brand)}</span><h1>${safe(p.name)}</h1><p class="description">${safe(p.story)}</p><div class="notes">${p.notes.map(n=>`<span class="note">${safe(n)}</span>`).join('')}</div><div class="divider"><div class="detail-label"><span>Выберите объём</span><span>Отливант</span></div><div id="availableSizes" class="sizes">${sizes.map(s=>`<button class="size ${String(s)===size?'active':''}" type="button" data-size="${s}" aria-pressed="${String(s)===size}">${s} мл</button>`).join('')}</div></div><p class="price" id="selectedPrice">${cash(p.prices[size])}</p><button type="button" class="button add-button" id="addToCart">Добавить в корзину <span>↗</span></button><p class="subtext">Каждый объём разливается в отдельный атомайзер. Товары и цены для демонстрации.</p></div>`;
  if(p.soldOut){by('#addToCart').disabled=true;by('#addToCart').textContent='Нет в наличии';all('[data-size]',target).forEach(x=>x.disabled=true)}
  target.addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(b){size=b.dataset.size;all('[data-size]',target).forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});by('#selectedPrice').textContent=cash(p.prices[size])}if(e.target.closest('#addToCart')&&!p.soldOut){const cart=getCart();const item=cart.find(x=>x.id===p.id&&String(x.size)===size);if(item)item.qty++;else cart.push({id:p.id,size,qty:1});saveCart(cart);setDrawer(true)}});
}

// ---------- Карусель баннеров на главной ----------
// Слайды — квадратные картинки в корне репозитория: banner-1.jpg ... banner-4.jpg.
// Добавите пятый баннер — просто допишите строку в список ниже.
const BANNERS = [
  {src:'banner-1.jpg', alt:'Баннер 1'},
  {src:'banner-2.jpg', alt:'Баннер 2'},
  {src:'banner-3.jpg', alt:'Баннер 3'},
  {src:'banner-4.jpg', alt:'Баннер 4'}
];

function initCarousel(){
  const box=by('#bannerCarousel');
  if(!box)return;
  box.innerHTML=BANNERS.map((b,i)=>`<div class="carousel-slide${i?'':' active'}"><img src="${b.src}" alt="${safe(b.alt)}" loading="${i?'lazy':'eager'}"></div>`).join('')
    +'<div class="carousel-dots">'+BANNERS.map((_,i)=>`<button type="button" class="carousel-dot${i?'':' active'}" data-slide="${i}" aria-label="Слайд ${i+1}"></button>`).join('')+'</div>';
  const slides=all('.carousel-slide',box), dots=all('.carousel-dot',box);
  let cur=0, timer=null;
  const show=i=>{cur=(i+BANNERS.length)%BANNERS.length;slides.forEach((s,j)=>s.classList.toggle('active',j===cur));dots.forEach((d,j)=>d.classList.toggle('active',j===cur))};
  const play=()=>{timer=setInterval(()=>show(cur+1),4000)};
  dots.forEach(d=>d.addEventListener('click',()=>{show(+d.dataset.slide);clearInterval(timer);play()}));
  let x0=null;
  box.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;clearInterval(timer)},{passive:true});
  box.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)show(cur+(dx<0?1:-1));x0=null;play()},{passive:true});
  play();
}

// ---------- Каталог аксессуаров (без фильтров) ----------
function accTile(a){
  return `<article class="card"><div class="product-art" style="--tone:${a.color}55"><img class="vial-photo" src="photos/${a.id}.jpg" alt="${safe(a.name)}"></div><div class="card-body"><span class="brand">Аксессуар</span><span class="name">${safe(a.name)}</span><p class="acc-desc">${safe(a.description)}</p><div class="card-bottom"><span>${cash(a.price)}</span><button type="button" class="acc-add" data-acc="${a.id}">В корзину ↗</button></div></div></article>`;
}

function initAccessories(){
  const grid=by('#accGrid');
  if(!grid)return;
  function draw(){
    const q=by('#accSearch')?by('#accSearch').value.toLocaleLowerCase('ru').trim():'';
    const sort=by('#accSort')?by('#accSort').value:'default';
    const list=ACCESSORIES.filter(a=>`${a.name} ${a.description||''}`.toLocaleLowerCase('ru').includes(q));
    if(sort==='cheap')list.sort((a,b)=>a.price-b.price);
    if(sort==='expensive')list.sort((a,b)=>b.price-a.price);
    if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));
    grid.innerHTML=list.length?list.map(accTile).join(''):'<p class="empty">Ничего не найдено. Попробуйте другой запрос.</p>';
    const cnt=by('#resultCount');if(cnt)cnt.textContent=`Найдено аксессуаров: ${list.length}`;
  }
  if(by('#accSearch'))by('#accSearch').addEventListener('input',draw);
  if(by('#accSort'))by('#accSort').addEventListener('change',draw);
  grid.addEventListener('click',e=>{
    const b=e.target.closest('[data-acc]');
    if(!b)return;
    const a=findAcc(b.dataset.acc);
    if(!a)return;
    const cart=getCart();
    const item=cart.find(x=>x.acc&&x.id===a.id);
    if(item)item.qty++;else cart.push({id:a.id,acc:true,qty:1});
    saveCart(cart);
    setDrawer(true);
  });
  draw();
}

// ---------- Карточка аксессуара (без выбора объёма) ----------
function renderAccDetail(target,a){
  document.title=`${a.name} | NICK PERFUMERY`;
  by('#crumbName').textContent=a.name;
  target.innerHTML=`<div class="product-hero" style="--tone:${a.color}55"><img class="vial-photo" src="photos/${a.id}.jpg" alt="${safe(a.name)}"></div><div class="product-details"><span class="eyebrow">Аксессуар</span><h1>${safe(a.name)}</h1><p class="description">${safe(a.description)}</p><p class="price">${cash(a.price)}</p><button type="button" class="button add-button" id="addToCart">Добавить в корзину <span>↗</span></button></div>`;
  target.addEventListener('click',e=>{
    if(e.target.closest('#addToCart')){
      const cart=getCart();
      const item=cart.find(x=>x.acc&&x.id===a.id);
      if(item)item.qty++;else cart.push({id:a.id,acc:true,qty:1});
      saveCart(cart);
      setDrawer(true);
    }
  });
}

document.addEventListener('DOMContentLoaded',()=>{initCommon();initCarousel();initHome();initCatalog();initAccessories();initDetail()});
