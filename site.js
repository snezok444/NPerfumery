'use strict';
// ===================== СКИДКИ НА НАБОРЫ =====================
// Скидка зависит ТОЛЬКО от количества отливантов в наборе (2/3/4/5)
// и одинакова для любого объёма (3, 5 и 10 мл).
// Меняйте проценты ниже — они применятся на ВСЕХ страницах сайта.
const SET_DISCOUNTS = { 2: 10, 3: 10, 4: 10, 5: 10 }; // <<< размер набора → скидка в процентах

// ===================== TELEGRAM-ЗАКАЗ =====================
// Имя бота из @BotFather без @.
// ВАЖНО: порядок ароматов в data.js менять нельзя — в ссылку зашиты индексы.
// Новые ароматы добавляйте только в конец списка data.js.
const BOT_USERNAME = 'nparfbot';

// ===================== БАННЕРЫ ГЛАВНОЙ (КАРУСЕЛЬ) =====================
// Расширение в списке указывать НЕ обязательно: скрипт сам перебирает
// .jpg, .jpeg, .png и .webp — и в корне репозитория, и в папке photos.
// Если файл не нашёлся ни в одном виде, слайд тихо выпадает из карусели,
// а остальные продолжают работать. Хотите другой порядок — правьте список.
const BANNERS = ['banner-1', 'banner-2', 'banner-3', 'banner-4'];
const CAROUSEL_PAUSE = 4000; // мс между сменами слайдов

// ===================== АРОМАТЫ НА ГЛАВНОЙ =====================
// Перечислите здесь id ароматов из data.js в нужном порядке —
// они и появятся в секции «Ароматы, которые вдохновляют».
// Пустой список — на главной снова будут первые три аромата каталога.
const FEATURED = ['NP-367', 'NP-405', 'NP-540', 'NP-738', 'NP-149', 'NP-236', 'NP-130', 'NP-790'];

const by = (selector, scope=document) => scope.querySelector(selector);
const all = (selector, scope=document) => [...scope.querySelectorAll(selector)];
const cash = n => `${Number(n).toFixed(0)} BYN`;
const findPerfume = id => PERFUMES.find(p => p.id === id);
const findAccessory = id => (typeof ACCESSORIES === 'undefined' ? null : ACCESSORIES.find(a => a.id === id));
const safe = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- Стили, которых нет в style.css ----------
(function () {
  const st = document.createElement('style');
  st.textContent =
    // позиции наборов в корзине
    '.cart-set-meta{font-size:13px;color:#6b655d;margin-top:2px}.cart-set-meta.cancelled{color:#8b1d2c}.cart-old{text-decoration:line-through;color:#9a938a;margin-right:8px}' +
    // подвал корзины: итог — цельная строка НАД кнопкой, кнопка на всю ширину
    '.cart-foot{display:flex;flex-direction:column;gap:10px}.cart-total{display:flex;align-items:baseline;justify-content:space-between;gap:16px}.cart-total .total-price{white-space:nowrap}#tgOrder{width:100%}' +
    // карусель главной: квадрат, смена слайдов плавным растворением
    '.carousel{position:relative;aspect-ratio:1/1;overflow:hidden;background:#e9e4dc}.carousel-slide{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s ease}.carousel-slide.active{opacity:1}.carousel-dots{position:absolute;left:0;right:0;bottom:12px;display:flex;gap:8px;justify-content:center;z-index:2}.carousel-dot{width:9px;height:9px;border-radius:50%;border:none;padding:0;background:rgba(255,255,255,.55);cursor:pointer}.carousel-dot.active{background:#fff}' +
    // описание аксессуара в карточке
    '.acc-desc{font-size:13px;color:#6b655d;margin:4px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}';
  document.head.appendChild(st);
})();

// ---------- Логика наборов ----------
const isSetItem = item => !!(item && item.set && item.set.gid && Number.isInteger(item.set.count));
// Скидка действует, только если набор полный: столько позиций, сколько заявлено.
const setDiscountOf = (cart, item) => {
  if (!isSetItem(item)) return 0;
  const peers = cart.filter(x => isSetItem(x) && x.set.gid === item.set.gid);
  return peers.length >= item.set.count ? (SET_DISCOUNTS[item.set.count] || 0) : 0;
};
const fullPriceOf = item => findPerfume(item.id).prices[item.size] * item.qty;
const finalPriceOf = (cart, item) => {
  const disc = setDiscountOf(cart, item);
  const full = fullPriceOf(item);
  return disc ? Math.round(full * (100 - disc) / 100) : full;
};

// Код заказа для ссылки на бота: индекс аромата в PERFUMES, объём, количество,
// а для наборов — номер группы и заявленный размер набора. Аксессуары
// кодируются как A<номер>-<количество>, парфюм — как раньше: <номер>-<объём>-<количество>.
function buildTgPayload(cart) {
  const gmap = {}; let g = 0;
  return cart.map(item => {
    const accIdx = (typeof ACCESSORIES !== 'undefined') ? ACCESSORIES.findIndex(a => a.id === item.id) : -1;
    if (accIdx >= 0) return `A${accIdx}-${item.qty}`;
    const idx = PERFUMES.findIndex(p => p.id === item.id);
    if (idx < 0) return null;
    const fields = [idx, item.size, item.qty];
    if (isSetItem(item)) {
      if (!(item.set.gid in gmap)) gmap[item.set.gid] = g++;
      fields.push(gmap[item.set.gid], item.set.count);
    }
    return fields.join('-');
  }).filter(Boolean).join('_');
}

function vial(perfume) {
  return `<img class="vial-photo" src="photos/${perfume.id}.jpg" alt="${safe(perfume.name)}">`;
}
function accPhoto(a) {
  return `<img class="vial-photo" src="photos/${a.id}.jpg" alt="${safe(a.name)}">`;
}

function tile(p) {
  const href = `product.html?id=${encodeURIComponent(p.id)}`;
  const vol = Math.min(...Object.keys(p.prices).map(Number));
  return `<article class="card"><a href="${href}" aria-label="Карточка ${safe(p.name)}"><div class="product-art" style="--tone:${p.color}55">${p.mark?`<span class="product-mark">${safe(p.mark)}</span>`:''}${p.soldOut?'<span class="stock-badge">Нет в наличии</span>':''}${vial(p)}</div></a><div class="card-body"><span class="brand">${safe(p.brand)}</span><a class="name" href="${href}">${safe(p.name)}</a><div class="card-bottom"><span>от ${cash(p.prices[vol])} · ${vol} мл</span><a class="circle-link" href="${href}" aria-label="Подробнее о ${safe(p.name)}">↗</a></div></div></article>`;
}

function accTile(a) {
  const href = `product.html?id=${encodeURIComponent(a.id)}`;
  return `<article class="card"><a href="${href}" aria-label="Карточка ${safe(a.name)}"><div class="product-art" style="--tone:${a.color||'#8b1d2c'}55">${a.soldOut?'<span class="stock-badge">Нет в наличии</span>':''}${accPhoto(a)}</div></a><div class="card-body"><span class="brand">Аксессуар</span><a class="name" href="${href}">${safe(a.name)}</a><p class="acc-desc">${safe(a.description)}</p><div class="card-bottom"><span>${cash(a.price)}</span><a class="circle-link" href="${href}" aria-label="Подробнее о ${safe(a.name)}">↗</a></div></div></article>`;
}

function getCart(){
  try {
    const c = JSON.parse(localStorage.getItem('noir-scent-cart') || '[]');
    if (!Array.isArray(c)) return [];
    return c.filter(x => {
      const p = findPerfume(x.id);
      if (p && p.prices[x.size] && Number.isInteger(x.qty) && x.qty > 0) return true;
      const a = findAccessory(x.id);
      return !!(a && Number.isInteger(x.qty) && x.qty > 0);
    });
  } catch { return []; }
}
function saveCart(cart){try{localStorage.setItem('noir-scent-cart',JSON.stringify(cart))}catch{} renderCart()}

function setDrawer(open){by('#cartDrawer').classList.toggle('open',open);by('#cartOverlay').classList.toggle('open',open);by('#cartDrawer').setAttribute('aria-hidden',String(!open));document.body.style.overflow=open?'hidden':'';if(open)by('#closeCart').focus()}

function renderCart(){
  const cart=getCart();
  by('#cartCounter').textContent=cart.reduce((a,b)=>a+b.qty,0);
  by('#cartContents').innerHTML=cart.length?cart.map((item,index)=>{
    const p=findPerfume(item.id);
    if(p){
      const isSet=isSetItem(item);
      const full=fullPriceOf(item);
      const disc=setDiscountOf(cart,item);
      const fin=finalPriceOf(cart,item);
      const meta=isSet
        ? (disc ? `${item.size} мл · набор из ${item.set.count} · скидка ${disc}%`
                : `${item.size} мл · набор из ${item.set.count} · <span class="cancelled">скидка набора отменена</span>`)
        : `${item.size} мл`;
      const controls=isSet
        ? `<button class="remove" data-index="${index}" data-remove="true">Удалить</button>`
        : `<button data-index="${index}" data-change="-1" aria-label="Уменьшить">−</button><span>${item.qty}</span><button data-index="${index}" data-change="1" aria-label="Увеличить">+</button><button class="remove" data-index="${index}" data-remove="true">Удалить</button>`;
      const price=disc?`<span class="cart-old">${cash(full)}</span>${cash(fin)}`:cash(full);
      return `<div class="cart-row"><div class="cart-chip" style="--tone:${p.color}55">${vial(p)}</div><div class="cart-info"><div class="cart-name">${safe(p.name)}</div><div class="cart-set-meta${isSet&&!disc?' cancelled':''}">${meta}</div><p>${price}</p><div class="quantity">${controls}</div></div></div>`;
    }
    const a=findAccessory(item.id);
    if(a){
      const controls=`<button data-index="${index}" data-change="-1" aria-label="Уменьшить">−</button><span>${item.qty}</span><button data-index="${index}" data-change="1" aria-label="Увеличить">+</button><button class="remove" data-index="${index}" data-remove="true">Удалить</button>`;
      return `<div class="cart-row"><div class="cart-chip" style="--tone:${a.color||'#8b1d2c'}55">${accPhoto(a)}</div><div class="cart-info"><div class="cart-name">${safe(a.name)}</div><p>${cash(a.price*item.qty)}</p><div class="quantity">${controls}</div></div></div>`;
    }
    return '';
  }).join(''):'<p class="subtext">В корзине пока пусто. Выберите аромат в каталоге.</p>';
  const total=cart.reduce((sum,item)=>{
    const p=findPerfume(item.id);
    if(p) return sum+finalPriceOf(cart,item);
    const a=findAccessory(item.id);
    return a ? sum + a.price*item.qty : sum;
  },0);
  by('#cartTotal').textContent=cash(total);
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
  // Текст заказа для запасного пути: если ссылка не влезает в лимит Telegram,
  // текст копируется и отправляется боту сообщением.
  function buildOrderText(cart){
    return 'Заказ NICK PERFUMERY:\n'+cart.map(item=>{
      const p=findPerfume(item.id);
      if(p){
        const disc=setDiscountOf(cart,item);
        const note=isSetItem(item)
          ? (disc?` (набор из ${item.set.count}, скидка ${disc}%)`:' (набор, скидка отменена)')
          : '';
        return `${p.brand} ${p.name}, ${item.size} мл × ${item.qty}${note} = ${cash(finalPriceOf(cart,item))}`;
      }
      const a=findAccessory(item.id);
      return a?`${a.name} × ${item.qty} = ${cash(a.price*item.qty)}`:'';
    }).filter(Boolean).join('\n')+`\nИтого: ${by('#cartTotal').textContent}`;
  }
  // Кнопка "Оформить в Telegram" живёт в подвале корзины, ПОД строкой "Итого".
  const cartFoot=by('#cartTotal') && by('#cartTotal').closest('.cart-foot');
  if(cartFoot){
    const tgBtn=document.createElement('button');
    tgBtn.type='button';
    tgBtn.className='button';
    tgBtn.id='tgOrder';
    tgBtn.textContent='Оформить в Telegram ↗';
    tgBtn.addEventListener('click',async()=>{
      const cart=getCart();
      if(!cart.length)return;
      const payload=buildTgPayload(cart);
      if(payload&&payload.length<=64){
        window.open(`https://t.me/${BOT_USERNAME}?start=${payload}`,'_blank');
        return;
      }
      try{await navigator.clipboard.writeText(buildOrderText(cart));
        alert('Корзина слишком длинная для ссылки. Состав заказа скопирован в буфер обмена — откройте бота и отправьте его сообщением.');}
      catch{alert('Состав заказа слишком длинный для ссылки. Откройте бота и отправьте его сообщением.');}
      window.open(`https://t.me/${BOT_USERNAME}`,'_blank');
    });
    cartFoot.appendChild(tgBtn);
  }
  renderCart();
}

// ---------- Карусель главной ----------
// Расширение в имени можно не указывать: скрипт перебирает .jpg/.jpeg/.png/.webp
// в корне репозитория и в папке photos. Несуществующий слайд тихо выпадает.
function initCarousel(){
  const root=by('#bannerCarousel');
  if(!root||!BANNERS.length)return;
  const PATHS=['','photos/'];
  const EXTS=['.jpg','.jpeg','.png','.webp'];
  const srcOf=name=>{
    if(/\.[a-z0-9]+$/i.test(name))return [name]; // имя уже с расширением — используем как есть
    const out=[];
    PATHS.forEach(dir=>EXTS.forEach(ext=>out.push(dir+name+ext)));
    return out;
  };
  const dotsWrap=document.createElement('div');
  dotsWrap.className='carousel-dots';
  const items=BANNERS.map((name,i)=>{
    const img=document.createElement('img');
    img.className='carousel-slide'+(i===0?' active':'');
    img.alt='Баннер '+(i+1);
    if(i)img.loading='lazy';
    const dot=document.createElement('button');
    dot.type='button';
    dot.className='carousel-dot'+(i===0?' active':'');
    dot.setAttribute('aria-label','Слайд '+(i+1));
    const it={img,dot,attempt:0,srcs:srcOf(name)};
    dot.addEventListener('click',()=>{show(alive().indexOf(it));restart();});
    img.addEventListener('error',()=>{
      it.attempt++;
      if(it.attempt<it.srcs.length){img.src=it.srcs[it.attempt];return;}
      img.remove();dot.remove();
      if(alive().length)show(0);
    });
    img.src=it.srcs[0];
    return it;
  });
  const alive=()=>items.filter(x=>x.img.isConnected);
  let cur=0,timer=null,sx=null;
  const show=i=>{
    const list=alive();if(!list.length)return;
    cur=((i%list.length)+list.length)%list.length;
    list.forEach((it,j)=>it.img.classList.toggle('active',j===cur));
    items.forEach(it=>it.dot.classList.toggle('active',list[cur]===it));
  };
  const restart=()=>{
    if(timer)clearInterval(timer);
    if(alive().length>1)timer=setInterval(()=>show(cur+1),CAROUSEL_PAUSE);
  };
  items.forEach(it=>{root.appendChild(it.img);dotsWrap.appendChild(it.dot);});
  root.appendChild(dotsWrap);
  root.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;},{passive:true});
  root.addEventListener('touchend',e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40){show(cur+(dx<0?1:-1));restart();}sx=null;});
  restart();
}

function initHome(){const target=by('#featured');if(!target)return;const pool=(Array.isArray(FEATURED)&&FEATURED.length?FEATURED.map(findPerfume).filter(Boolean):PERFUMES.slice(0,3));target.innerHTML=pool.map(tile).join('')}

function initCatalog(){const target=by('#catalogGrid');if(!target)return;let family='Все';const families=['Все',...new Set(PERFUMES.map(p=>p.family))];by('#categoryFilters').innerHTML=families.map(f=>`<button type="button" class="filter ${f==='Все'?'active':''}" data-family="${safe(f)}">${safe(f)}</button>`).join('');
  function draw(){const q=by('#catalogSearch').value.toLocaleLowerCase('ru').trim();const sort=by('#catalogSort').value;const priceOf=p=>Math.min(...Object.values(p.prices));const list=PERFUMES.filter(p=>(family==='Все'||p.family===family)&&[p.brand,p.name,p.family,p.id,...p.notes].join(' ').toLocaleLowerCase('ru').includes(q));if(sort==='cheap')list.sort((a,b)=>priceOf(a)-priceOf(b));if(sort==='expensive')list.sort((a,b)=>priceOf(b)-priceOf(a));if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));target.innerHTML=list.length?list.map(tile).join(''):'<p class="empty">Ничего не найдено. Попробуйте другой запрос.</p>';by('#resultCount').textContent=`Найдено ароматов: ${list.length}`}
  by('#categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-family]');if(!b)return;family=b.dataset.family;all('.filter',by('#categoryFilters')).forEach(el=>el.classList.toggle('active',el===b));draw()});by('#catalogSearch').addEventListener('input',draw);by('#catalogSort').addEventListener('change',draw);draw();
}

// ---------- Страница аксессуаров ----------
function initAccessories(){
  const grid=by('#accGrid')||by('#accessoryGrid');
  if(!grid||typeof ACCESSORIES==='undefined')return;
  const search=by('#accSearch'),sort=by('#catalogSort')||by('#accSort');
  const draw=()=>{
    let list=[...ACCESSORIES];
    if(search){const q=search.value.toLocaleLowerCase('ru').trim();if(q)list=list.filter(a=>[a.id,a.name,a.description].join(' ').toLocaleLowerCase('ru').includes(q));}
    if(sort){const v=sort.value;if(v==='cheap')list.sort((a,b)=>a.price-b.price);if(v==='expensive')list.sort((a,b)=>b.price-a.price);if(v==='name')list.sort((a,b)=>a.name.localeCompare(b.name));}
    grid.innerHTML=list.length?list.map(accTile).join(''):'<p class="empty">Ничего не найдено. Попробуйте другой запрос.</p>';
    const count=by('#resultCount');
    if(count)count.textContent=`Найдено аксессуаров: ${list.length}`;
  };
  if(search)search.addEventListener('input',draw);
  if(sort)sort.addEventListener('change',draw);
  draw();
}

function initDetail(){
  const target=by('#productLayout');
  if(!target)return;
  const id=new URLSearchParams(location.search).get('id');
  // Аксессуар: картинка, описание, цена и кнопка — без выбора объёма.
  const acc=id?findAccessory(id):null;
  if(acc){
    document.title=`${acc.name} | NICK PERFUMERY`;
    const crumb=by('#crumbName');
    if(crumb)crumb.textContent=acc.name;
    target.innerHTML=`<div class="product-hero" style="--tone:${acc.color||'#8b1d2c'}55">${accPhoto(acc)}</div><div class="product-details"><span class="eyebrow">Аксессуар</span><h1>${safe(acc.name)}</h1><p class="description">${safe(acc.description)}</p><p class="price" id="selectedPrice">${cash(acc.price)}</p><button type="button" class="button add-button" id="addToCart">Добавить в корзину <span>↗</span></button></div>`;
    if(acc.soldOut){by('#addToCart').disabled=true;by('#addToCart').textContent='Нет в наличии';}
    target.addEventListener('click',e=>{
      if(e.target.closest('#addToCart')&&!acc.soldOut){
        const cart=getCart();
        const item=cart.find(x=>x.id===acc.id);
        if(item)item.qty++;else cart.push({id:acc.id,qty:1});
        saveCart(cart);setDrawer(true);
      }
    });
    return;
  }
  const p=id?findPerfume(id):PERFUMES[0];
  if(!p){target.innerHTML='<p>Такого аромата нет. <a href="catalog.html">Вернуться в каталог</a>.</p>';return}
  document.title=`${p.name} | NICK PERFUMERY`;by('#crumbName').textContent=p.name;const sizes=Object.keys(p.prices).map(Number).sort((a,b)=>a-b);let size=String(sizes[0]);target.innerHTML=`<div class="product-hero" style="--tone:${p.color}55">${vial(p)}</div><div class="product-details"><span class="eyebrow">${safe(p.brand)}</span><h1>${safe(p.name)}</h1><p class="description">${safe(p.story)}</p><div class="notes">${p.notes.map(n=>`<span class="note">${safe(n)}</span>`).join('')}</div><div class="divider"><div class="detail-label"><span>Выберите объём</span><span>Отливант</span></div><div id="availableSizes" class="sizes">${sizes.map(s=>`<button class="size ${String(s)===size?'active':''}" type="button" data-size="${s}" aria-pressed="${String(s)===size}">${s} мл</button>`).join('')}</div></div><p class="price" id="selectedPrice">${cash(p.prices[size])}</p><button type="button" class="button add-button" id="addToCart">Добавить в корзину <span>↗</span></button><p class="subtext">Каждый объём разливается в отдельный атомайзер. Товары и цены для демонстрации.</p></div>`;
  if(p.soldOut){by('#addToCart').disabled=true;by('#addToCart').textContent='Нет в наличии';all('[data-size]',target).forEach(x=>x.disabled=true)}
  target.addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(b){size=b.dataset.size;all('[data-size]',target).forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});by('#selectedPrice').textContent=cash(p.prices[size])}if(e.target.closest('#addToCart')&&!p.soldOut){const cart=getCart();const item=cart.find(x=>x.id===p.id&&String(x.size)===size);if(item)item.qty++;else cart.push({id:p.id,size,qty:1});saveCart(cart);setDrawer(true)}});
}

document.addEventListener('DOMContentLoaded',()=>{initCommon();initHome();initCatalog();initAccessories();initDetail();initCarousel()});
