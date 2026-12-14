/* Daftar finance tools: local-first companion to the main data store. */
(() => {
  const $ = s => document.querySelector(s);
  let ctx, active = 'installments';
  const labels = { installments:'اقساط', budgets:'بودجه‌بندی', checks:'چک‌ها', debts:'طلب و بدهی', assets:'دارایی‌ها', reminders:'یادآورها' };
  const fields = {
    installments:[['title','عنوان قسط'],['total','مبلغ کل'],['count','تعداد اقساط'],['paid','تعداد پرداخت‌شده'],['due','سررسید بعدی (YYYY-MM-DD)']],
    budgets:[['title','عنوان'],['limit','سقف بودجه ماهانه'],['categoryId','دسته‌بندی (انتخابی)']],
    checks:[['title','شرح چک'],['amount','مبلغ'],['due','سررسید (YYYY-MM-DD)'],['kind','دریافتی یا پرداختی (in/out)'],['status','وضعیت (open/paid)']],
    debts:[['title','نام شخص / شرح'],['amount','مبلغ'],['due','سررسید (YYYY-MM-DD)'],['kind','طلب یا بدهی (receivable/payable)'],['status','وضعیت (open/settled)']],
    assets:[['title','نام دارایی'],['quantity','مقدار'],['price','قیمت فعلی هر واحد'],['unit','واحد'],['initialPrice','قیمت خرید هر واحد']],
  };
  const arr = key => ctx.data[key] || (ctx.data[key] = []);
  const fa = n => new Intl.NumberFormat('fa-IR').format(Number(n)||0);
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(){
    const nav=$('.nav'); if(!nav || $('#view-finance')) return;
    const b=document.createElement('button'); b.className='nav-item'; b.dataset.view='finance'; b.innerHTML='<span>▦</span><span>امور مالی</span>'; nav.insertBefore(b,nav.querySelector('[data-view="settings"]'));
    const section=document.createElement('section'); section.className='view'; section.id='view-finance';
    section.innerHTML='<div class="card"><div class="card-head"><h3>مدیریت مالی پیشرفته</h3><span class="muted small">اطلاعات به‌صورت محلی ذخیره می‌شوند</span></div><div class="seg finance-tabs" id="financeTabs"></div><div id="financePanel" style="margin-top:18px"></div></div>';
    $('.main').appendChild(section);
    const lockScreen=document.createElement('div');lockScreen.id='financeLockScreen';lockScreen.innerHTML='<div class="card"><h2>دفتر قفل است</h2><p>برای ادامه هویت خود را تأیید کنید.</p><button class="btn primary" id="financeHelloUnlock" style="display:none">ورود با Windows Hello</button><p id="financeHelloError" class="muted"></p><div class="muted" style="margin:12px 0">یا با رمز ورود ادامه دهید:</div><input id="financePinInput" type="password" inputmode="numeric" autocomplete="current-password" placeholder="رمز ورود"><button class="btn primary" id="financeUnlock">باز کردن قفل</button><p id="financePinError" class="muted"></p></div>';document.body.appendChild(lockScreen);
    $('#financeUnlock').onclick=unlock;
    initWindowsHello();
    $('#financePinInput').addEventListener('keydown',e=>{if(e.key==='Enter')unlock();});
    b.onclick=()=>ctx.go('finance');
    Object.entries(labels).forEach(([k,v])=>{const x=document.createElement('button');x.dataset.tab=k;x.textContent=v;$('#financeTabs').appendChild(x);x.onclick=()=>show(k);});
  }
  function save(){ctx.persist();ctx.render();}
  function categoryOptions(selected=''){const cats=(ctx.data.categories||[]).filter(c=>c.type==='expense');return '<option value="">بدون اتصال به دسته</option>'+cats.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===selected?'selected':'')+'>'+esc(c.name)+'</option>').join('');}
  function edit(key,id=null){
    const old=id?arr(key).find(x=>x.id===id):null, modal=document.createElement('div');modal.className='overlay open';modal.style.zIndex='1000';
    const inputs=fields[key].map(([field,label])=>{if(field==='categoryId')return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'" required>'+categoryOptions(old?.categoryId||'')+'</select></div>';const numeric=['total','count','paid','limit','amount','quantity','price','initialPrice'].includes(field),value=old?.[field]??(field==='status'?'open':field==='kind'?(key==='checks'?'in':'receivable'):'');return '<div class="field"><label>'+esc(label)+'</label><input name="'+field+'" '+(numeric?'type="number" inputmode="decimal" min="0" step="any"':'type="text"')+' value="'+esc(value)+'" required /></div>';}).join('');
    modal.innerHTML='<div class="modal small-modal"><div class="modal-head"><h3>'+(old?'ویرایش مورد':'افزودن مورد')+'</h3><button class="icon-btn" data-x>×</button></div><form id="financeEditor">'+inputs+'<div class="modal-foot"><button type="button" class="btn soft" data-x>انصراف</button><button class="btn primary" type="submit">ذخیره</button></div></form></div>';document.body.appendChild(modal);
    const close=()=>modal.remove();modal.querySelectorAll('[data-x]').forEach(b=>b.onclick=close);modal.addEventListener('mousedown',e=>{if(e.target===modal)close();});
    modal.querySelector('form').onsubmit=e=>{e.preventDefault();const vals={};for(const [field] of fields[key]){const el=modal.querySelector('[name="'+field+'"]');vals[field]=['total','count','paid','limit','amount','quantity','price','initialPrice'].includes(field)?Number(el.value):el.value.trim();}
      if(Object.entries(vals).some(([k,v])=>['total','count','paid','limit','amount','quantity','price','initialPrice'].includes(k)&&(!Number.isFinite(v)||v<0))){alert('مقادیر عددی باید معتبر و غیرمنفی باشند.');return;}if(key==='budgets'&&!vals.categoryId){alert('برای بودجه یک دسته‌بندی انتخاب کنید.');return;}if(old)Object.assign(old,vals);else arr(key).push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),...vals});save();close();show(key);};
    modal.querySelector('input,select')?.focus();
  }
  function add(key){edit(key);}
  function remove(key,id){if(!confirm('این مورد حذف شود؟'))return;ctx.data[key]=arr(key).filter(x=>x.id!==id);save();show(key);}
  function table(key){const rows=arr(key);if(!rows.length)return '<p class="muted">هنوز موردی ثبت نشده است.</p>';return '<div class="table-wrap"><table class="table"><thead><tr>'+fields[key].map(x=>'<th>'+esc(x[1])+'</th>').join('')+'<th>ارزش و عملیات</th></tr></thead><tbody>'+rows.map(x=>{const cells=fields[key].map(([f])=>'<td>'+esc(f==='categoryId'?(ctx.data.categories.find(c=>c.id===x[f])?.name||'—'):x[f]??'—')+'</td>').join(''),value=key==='assets'?Number(x.quantity||0)*Number(x.price||0):0,gain=key==='assets'&&Number(x.initialPrice)>0?(Number(x.price)-Number(x.initialPrice))*Number(x.quantity):0;return '<tr>'+cells+'<td>'+(key==='assets'?fa(value)+'<small> · سود/زیان '+fa(gain)+' ('+fa(Number(x.initialPrice)?(Number(x.price)/Number(x.initialPrice)-1)*100:0)+'٪)</small><br>':'')+'<button class="btn soft" data-edit="'+esc(x.id)+'">ویرایش</button> <button class="btn danger" data-del="'+esc(x.id)+'">حذف</button></td></tr>';}).join('')+'</tbody></table></div>';}
  function budgetView(){const rows=arr('budgets');if(!rows.length)return '<p class="muted">برای شروع، بودجه هر دسته را اضافه کنید.</p>';const tx=ctx.data.transactions||[];return rows.map(x=>{const spent=tx.filter(t=>t.type==='expense'&&t.categoryId===x.categoryId).reduce((s,t)=>s+Number(t.amount),0),p=x.limit?Math.min(100,spent/x.limit*100):0,cat=ctx.data.categories.find(c=>c.id===x.categoryId);return '<div style="padding:12px 0"><b>'+esc(cat?.name||x.title)+'</b><span style="float:left">'+fa(spent)+' / '+fa(x.limit)+'</span><div style="height:8px;background:var(--border);border-radius:9px;margin-top:10px;overflow:hidden"><div style="height:100%;width:'+p+'%;background:var(--accent,#5b9dff)"></div></div><button class="btn soft" data-edit="'+esc(x.id)+'">ویرایش</button> <button class="btn danger" data-del="'+esc(x.id)+'">حذف</button></div>';}).join('');}
  function reminders(){
    const today=new Date();today.setHours(0,0,0,0);const all=[...arr('installments').map(x=>({...x,kind:'قسط'})),...arr('checks').filter(x=>x.status!=='paid').map(x=>({...x,kind:'چک'})),...arr('debts').filter(x=>x.status!=='settled').map(x=>({...x,kind:'طلب/بدهی'}))];
    return all.filter(x=>x.due).map(x=>{const d=new Date(x.due+'T00:00:00');const days=Math.ceil((d-today)/86400000);return {...x,days};}).filter(x=>x.days>=0&&x.days<=30).sort((a,b)=>a.days-b.days);
  }
  function show(key){
    active=key; $('#financeTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.tab===key));
    const panel=$('#financePanel');
    if(fields[key])panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h3>'+labels[key]+'</h3><button class="btn primary" id="financeAdd">افزودن مورد</button></div>'+ (key==='budgets'?budgetView():table(key));
    else if(key==='reminders'){const r=reminders();panel.innerHTML='<h3>سررسیدهای ۳۰ روز آینده</h3>'+ (r.length?r.map(x=>'<p>'+esc(x.kind)+' · '+esc(x.title)+' — '+esc(x.due)+' ('+(x.days===0?'امروز':fa(x.days)+' روز دیگر')+')</p>').join(''):'<p class="muted">سررسید نزدیکی ثبت نشده است.</p>')+'<button class="btn soft" id="notifyEnable">فعال‌سازی اعلان‌ها</button>'; }
    else if(key==='security'){panel.innerHTML='<h3>قفل برنامه</h3><p class="muted">رمز عددی به‌صورت هش‌شده ذخیره می‌شود. در ویندوز می‌توانید Windows Hello را هم فعال کنید.</p><button class="btn primary" id="pinSet">تنظیم / تغییر رمز</button><button class="btn soft" id="pinLock">قفل همین حالا</button> <button class="btn danger" id="pinRemove">حذف رمز</button><div id="windowsHelloSettings" style="margin-top:14px"></div>'; }
    else {panel.innerHTML='<h3>بررسی به‌روزرسانی</h3><p class="muted" id="updateStatus">برای بررسی نسخه جدید به اینترنت نیاز است.</p><button class="btn primary" id="checkUpdate">بررسی نسخه جدید</button>'; }
    if($('#financeAdd'))$('#financeAdd').onclick=()=>add(key);\n    panel.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(key,b.dataset.edit));
    if(key==='security')setupWindowsHelloSettings();
    panel.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(key,b.dataset.del));
    $('#notifyEnable')?.addEventListener('click',async()=>{const native=window.__TAURI__?.notification;if(native){try{let granted=await native.isPermissionGranted();if(!granted)granted=(await native.requestPermission())==='granted';if(granted){localStorage.setItem('daftar-reminders-enabled','1');notifyDueItems();alert('اعلان‌های سیستم فعال شدند.');}else alert('اجازه نمایش اعلان داده نشد.');}catch(e){alert('فعال‌سازی اعلان ناموفق بود: '+e);}}else if('Notification'in window){const p=await Notification.requestPermission();if(p==='granted'){localStorage.setItem('daftar-reminders-enabled','1');notifyDueItems();alert('یادآوری‌ها فعال شدند.');}else alert('اجازه نمایش اعلان داده نشد.');}else alert('اعلان سیستم در این دستگاه پشتیبانی نمی‌شود.');});
    $('#pinSet')?.addEventListener('click',async()=>{const pin=prompt('رمز عددی حداقل ۴ رقمی را وارد کنید:');if(!pin)return;if(!/^\d{4,12}$/.test(pin)){alert('رمز باید ۴ تا ۱۲ رقم باشد.');return;}const salt=crypto.getRandomValues(new Uint8Array(16));const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},key,256);ctx.data.settings.pinSalt=Array.from(salt).join(',');ctx.data.settings.pinHash=Array.from(new Uint8Array(bits)).join(',');save();alert('رمز تنظیم شد.');});
    $('#pinLock')?.addEventListener('click',()=>lock());
    $('#checkUpdate')?.addEventListener('click',checkForUpdates);
  }
  const isWindows = /Windows/i.test(navigator.userAgent);
  async function invokeNative(command){
    const invoke=window.__TAURI__?.core?.invoke;
    if(!invoke)throw new Error('رابط بومی برنامه در دسترس نیست.');
    return invoke(command);
  }
  async function initWindowsHello(){
    const button=$('#financeHelloUnlock');
    if(!button||!isWindows)return;
    try{
      const available=await invokeNative('windows_hello_available');
      if(available){button.style.display='inline-flex';button.onclick=async()=>{
        button.disabled=true;$('#financeHelloError').textContent='در انتظار تأیید Windows Hello…';
        try{const verified=await invokeNative('windows_hello_verify');if(verified){$('#financeLockScreen').classList.remove('visible');$('#financeHelloError').textContent='';}else $('#financeHelloError').textContent='تأیید انجام نشد؛ می‌توانید با رمز ورود ادامه دهید.';}
        catch(e){$('#financeHelloError').textContent='Windows Hello در دسترس نیست؛ با رمز ورود وارد شوید.';}
        finally{button.disabled=false;}
      };}
    }catch(e){/* PIN remains available if the native API is unavailable. */}
  }
  async function setupWindowsHelloSettings(){
    const host=$('#windowsHelloSettings');if(!host||!isWindows)return;
    host.innerHTML='<p class="muted">در حال بررسی Windows Hello…</p>';
    try{
      const available=await invokeNative('windows_hello_available');
      host.innerHTML=available
        ? '<p>Windows Hello روی این دستگاه آماده استفاده است.</p><button class="btn soft" id="helloTest">آزمایش ورود بیومتریک</button><p class="muted" id="helloTestStatus"></p>'
        : '<p class="muted">Windows Hello تنظیم نشده یا روی این دستگاه در دسترس نیست. از تنظیمات Windows گزینه Sign-in options را بررسی کنید؛ رمز دفتر همچنان فعال است.</p>';
      $('#helloTest')?.addEventListener('click',async()=>{
        const status=$('#helloTestStatus');status.textContent='در انتظار تأیید…';
        try{status.textContent=(await invokeNative('windows_hello_verify'))?'تأیید Windows Hello موفق بود.':'تأیید لغو شد یا ناموفق بود.';}
        catch(e){status.textContent='خطا در اجرای Windows Hello؛ رمز دفتر همچنان قابل استفاده است.';}
      });
    }catch(e){host.innerHTML='<p class="muted">امکان بررسی Windows Hello وجود ندارد؛ ورود با رمز فعال است.</p>';}
  }
  async function verifyPin(pin){
    const s=ctx.data.settings;if(!s.pinHash||!/^\d{4,12}$/.test(pin))return false;
    const salt=new Uint8Array(s.pinSalt.split(',').map(Number));const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},key,256);
    return Array.from(new Uint8Array(bits)).join(',')===s.pinHash;
  }
  async function lock(){
    if(!ctx.data.settings.pinHash){alert('ابتدا رمز برنامه را تنظیم کنید.');return;}
    $('#financeLockScreen').classList.add('visible');$('#financePinInput').value='';$('#financePinInput').focus();
  }
  async function unlock(){
    const ok=await verifyPin($('#financePinInput').value);
    if(!ok){$('#financePinError').textContent='رمز اشتباه است.';$('#financePinInput').value='';return;}
    $('#financeLockScreen').classList.remove('visible');$('#financePinError').textContent='';
  }
  function compareVersions(a,b){const x=String(a).replace(/^v/,'').split('.').map(Number),y=String(b).replace(/^v/,'').split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d;}return 0;}
  async function checkForUpdates(){const status=$('#updateStatus'),button=$('#checkUpdate');if(button)button.disabled=true;if(status)status.textContent='در حال بررسی نسخه منتشرشده…';try{const response=await fetch('https://api.github.com/repos/sarenkaido/drafter/releases/latest',{headers:{Accept:'application/vnd.github+json'}});if(!response.ok)throw new Error('HTTP '+response.status);const release=await response.json();const latest=String(release.tag_name||'').replace(/^v/,'');const current='1.4.2';if(!/^\d+\.\d+\.\d+$/.test(latest))throw new Error('نسخه نامعتبر');if(compareVersions(latest,current)>0){if(status)status.textContent='نسخه جدید '+latest+' منتشر شده است.';let link=$('#openLatestRelease');if(!link){link=document.createElement('a');link.id='openLatestRelease';link.className='btn soft';link.textContent='دریافت نسخه جدید';$('#financePanel').appendChild(link);}link.href=release.html_url||'https://github.com/sarenkaido/drafter/releases/latest';link.target='_blank';link.rel='noopener noreferrer';}else if(status)status.textContent='برنامه به‌روز است. نسخه فعلی: '+current;}catch(e){if(status)status.textContent='بررسی به‌روزرسانی ناموفق بود. اتصال اینترنت را بررسی کنید یا صفحه انتشارها را باز کنید.';let link=$('#openLatestRelease');if(!link){link=document.createElement('a');link.id='openLatestRelease';link.className='btn soft';link.textContent='صفحه انتشارها';$('#financePanel').appendChild(link);}link.href='https://github.com/sarenkaido/drafter/releases/latest';link.target='_blank';link.rel='noopener noreferrer';}finally{if(button)button.disabled=false;}}
  async function notifyDueItems(){if(localStorage.getItem('daftar-reminders-enabled')!=='1')return;const native=window.__TAURI__?.notification;const browserOk='Notification'in window&&Notification.permission==='granted';if(!native&&!browserOk)return;const today=new Date().toISOString().slice(0,10);for(const item of reminders().filter(x=>x.days<=3)){const key='daftar-notified:'+today+':'+item.id;if(localStorage.getItem(key))continue;const body=item.kind+' · '+item.title+' · '+item.due;try{if(native)await native.sendNotification({title:'یادآوری دفتر',body});else new Notification('یادآوری دفتر',{body});localStorage.setItem(key,'1');}catch(e){/* permission may have been revoked */}}}
  function init(context){ctx=context;mount();mountSettingsTools();notifyDueItems();setInterval(notifyDueItems,30*60*1000);}
  function mountSettingsTools(){const host=document.querySelector('#financeSettingsTools');if(!host||host.dataset.ready)return;host.dataset.ready='1';host.innerHTML='<div class="card" style="margin-top:16px"><h3>امنیت و قفل برنامه</h3><p class="muted">رمز عددی به‌صورت هش‌شده ذخیره می‌شود.</p><button class="btn primary" id="pinSet">تنظیم / تغییر رمز</button> <button class="btn soft" id="pinLock">قفل همین حالا</button><div id="windowsHelloSettings" style="margin-top:12px"></div></div><div class="card" style="margin-top:16px"><h3>به‌روزرسانی برنامه</h3><p class="muted" id="updateStatus">برای بررسی نسخه جدید به اینترنت نیاز است.</p><button class="btn primary" id="checkUpdate">بررسی نسخه جدید</button></div>';setupWindowsHelloSettings();$('#pinSet')?.addEventListener('click',async()=>{const pin=prompt('رمز عددی حداقل ۴ رقمی را وارد کنید:');if(!pin)return;if(!/^\\d{4,12}$/.test(pin)){alert('رمز باید ۴ تا ۱۲ رقم باشد.');return;}const salt=crypto.getRandomValues(new Uint8Array(16));const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},key,256);ctx.data.settings.pinSalt=Array.from(salt).join(',');ctx.data.settings.pinHash=Array.from(new Uint8Array(bits)).join(',');save();alert('رمز تنظیم شد.');});$('#pinLock')?.addEventListener('click',()=>lock());$('#pinRemove')?.addEventListener('click',()=>{if(!ctx.data.settings.pinHash)return alert('رمزی تنظیم نشده است.');if(confirm('رمز برنامه حذف شود؟')){delete ctx.data.settings.pinHash;delete ctx.data.settings.pinSalt;save();alert('رمز حذف شد.');}});$('#checkUpdate')?.addEventListener('click',checkForUpdates);}
  function render(){show(active);notifyDueItems();}
  window.DaftarFinance={init,render};
})();