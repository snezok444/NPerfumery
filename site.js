'use strict';
const by = (selector, scope=document) => scope.querySelector(selector);
const all = (selector, scope=document) => [...scope.querySelectorAll(selector)];
const cash = n => `${Number(n).toFixed(0)} BYN`;
const findPerfume = id => PERFUMES.find(p => p.id === id);
const safe = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function vial(perfume) {
  return `<img class="vial-photo" src="photos/${perfume.id}.jpg" alt="${perfume.name}">`;
}


function tile(p) {
  const href = `product.html?id=${encodeURIComponent(p.id)}`;
  const vol = Math.min(...Object.keys(p.prices).map(Number));
  return `<article class="card"><a href="${href}" aria-label="Карточка ${safe(p.name)}"><div class="product-art" style="--tone:${p.color}55">${p.mark?`<span class="product-mark">${safe(p.mark)}</span>`:''}${vial(p)}</div></a><div class="card-body"><span class="brand">${safe(p.brand)}</span><a class="name" href="${href}">${safe(p.name)}</a><div class="card-bottom"><span>от ${cash(p.prices[vol])} · ${vol} мл</span><a class="circle-link" href="${href}" aria-label="Подробнее о ${safe(p.name)}">↗</a></div></div></article>`;
}

function getCart(){try {const c=JSON.parse(localStorage.getItem('noir-scent-cart')||'[]');return Array.isArray(c)?c.filter(x=>findPerfume(x.id)&&findPerfume(x.id).prices[x.size]&&Number.isInteger(x.qty)&&x.qty>0):[]}catch{return []}}
function saveCart(cart){try{localStorage.setItem('noir-scent-cart',JSON.stringify(cart))}catch{} renderCart()}
function setDrawer(open){by('#cartDrawer').classList.toggle('open',open);by('#cartOverlay').classList.toggle('open',open);by('#cartDrawer').setAttribute('aria-hidden',String(!open));document.body.style.overflow=open?'hidden':'';if(open)by('#closeCart').focus()}
function renderCart(){const cart=getCart();by('#cartCounter').textContent=cart.reduce((a,b)=>a+b.qty,0);by('#cartContents').innerHTML=cart.length?cart.map((item,index)=>{const p=findPerfume(item.id);return `<div class="cart-row"><div class="cart-chip" style="--tone:${p.color}55">${vial(p)}</div><div class="cart-info"><div class="cart-name">${safe(p.name)}</div><p>${item.size} мл · ${cash(p.prices[item.size])}</p><div class="quantity"><button data-index="${index}" data-change="-1" aria-label="Уменьшить">−</button><span>${item.qty}</span><button data-index="${index}" data-change="1" aria-label="Увеличить">+</button><button class="remove" data-index="${index}" data-remove="true">Удалить</button></div></div></div>`}).join(''):'<p class="subtext">В корзине пока пусто. Выберите аромат в каталоге.</p>';
  const total=cart.reduce((sum,item)=>sum+findPerfume(item.id).prices[item.size]*item.qty,0);
  by('#cartTotal').textContent=cash(total);by('#copyOrder').disabled=!cart.length;
}
function initCommon(){
  by('#openCart').addEventListener('click',()=>setDrawer(true));by('#closeCart').addEventListener('click',()=>setDrawer(false));by('#cartOverlay').addEventListener('click',()=>setDrawer(false));document.addEventListener('keydown',e=>{if(e.key==='Escape')setDrawer(false)});
  by('#menuToggle').addEventListener('click',()=>{const state=by('#mainNav').classList.toggle('open');by('#menuToggle').setAttribute('aria-expanded',String(state))});
  by('#cartContents').addEventListener('click',e=>{const b=e.target.closest('[data-index]');if(!b)return;const cart=getCart(),i=Number(b.dataset.index);if(!cart[i])return;if(b.dataset.remove){cart.splice(i,1)}else{cart[i].qty+=Number(b.dataset.change);if(cart[i].qty<=0)cart.splice(i,1)}saveCart(cart)});
  by('#copyOrder').addEventListener('click',async()=>{const cart=getCart();if(!cart.length)return;const text='Заказ парфюмерии:\n'+cart.map(item=>{const p=findPerfume(item.id);return `${p.brand} ${p.name}, ${item.size} мл × ${item.qty} = ${cash(p.prices[item.size]*item.qty)}`}).join('\n')+`\nИтого: ${by('#cartTotal').textContent}`;
   try{await navigator.clipboard.writeText(text);by('#copyOrder').textContent='Заказ скопирован ✓'}catch{by('#copyOrder').textContent='Не удалось скопировать'}setTimeout(()=>by('#copyOrder').textContent='Скопировать заказ ↗',2400)
  });renderCart();
}
function initHome(){const target=by('#featured');if(target)target.innerHTML=PERFUMES.slice(0,3).map(tile).join('')}
function initCatalog(){const target=by('#catalogGrid');if(!target)return;let family='Все';const families=['Все',...new Set(PERFUMES.map(p=>p.family))];by('#categoryFilters').innerHTML=families.map(f=>`<button type="button" class="filter ${f==='Все'?'active':''}" data-family="${safe(f)}">${safe(f)}</button>`).join('');
  function draw(){const q=by('#catalogSearch').value.toLocaleLowerCase('ru').trim();const sort=by('#catalogSort').value;const list=PERFUMES.filter(p=>(family==='Все'||p.family===family)&&[p.brand,p.name,p.family,p.id,...p.notes].join(' ').toLocaleLowerCase('ru').includes(q));if(sort==='cheap')list.sort((a,b)=>a.prices[2]-b.prices[2]);if(sort==='expensive')list.sort((a,b)=>b.prices[2]-a.prices[2]);if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));target.innerHTML=list.length?list.map(tile).join(''):'<p class="empty">Ничего не найдено. Попробуйте другой запрос.</p>';by('#resultCount').textContent=`Найдено ароматов: ${list.length}`}
  by('#categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-family]');if(!b)return;family=b.dataset.family;all('.filter',by('#categoryFilters')).forEach(el=>el.classList.toggle('active',el===b));draw()});by('#catalogSearch').addEventListener('input',draw);by('#catalogSort').addEventListener('change',draw);draw();
}
function initDetail(){const target=by('#productLayout');if(!target)return;const id=new URLSearchParams(location.search).get('id');const p=id?findPerfume(id):PERFUMES[0];if(!p){target.innerHTML='<p>Такого аромата нет. <a href="catalog.html">Вернуться в каталог</a>.</p>';return}document.title=`${p.name} | SCENT ATELIER`;by('#crumbName').textContent=p.name;let size='5';target.innerHTML=`<div class="product-hero" style="--tone:${p.color}55">${vial(p)}<div class="glass-note"><strong>Find your signature</strong><span>Парфюмерия на розлив</span></div></div><div class="product-details"><span class="eyebrow">${safe(p.brand)}</span><h1>${safe(p.name)}</h1><p class="description">${safe(p.story)}</p><div class="notes">${p.notes.map(n=>`<span class="note">${safe(n)}</span>`).join('')}</div><div class="divider"><div class="detail-label"><span>Выберите объём</span><span>Отливант</span></div><div id="availableSizes" class="sizes">${Object.keys(p.prices).map(s=>`<button class="size ${s===size?'active':''}" type="button" data-size="${s}" aria-pressed="${s===size}">${s} мл</button>`).join('')}</div></div><p class="price" id="selectedPrice">${cash(p.prices[size])}</p><button type="button" class="button add-button" id="addToCart">Добавить в корзину <span>↗</span></button><p class="subtext">Каждый объём разливается в отдельный атомайзер. Визуал флаконов стилизован. Товары и цены для демонстрации.</p></div>`;
  target.addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(b){size=b.dataset.size;all('[data-size]',target).forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});by('#selectedPrice').textContent=cash(p.prices[size])}if(e.target.closest('#addToCart')){const cart=getCart();const item=cart.find(x=>x.id===p.id&&String(x.size)===size);if(item)item.qty++;else cart.push({id:p.id,size,qty:1});saveCart(cart);setDrawer(true)}});
}
document.addEventListener('DOMContentLoaded',()=>{initCommon();initHome();initCatalog();initDetail()});
