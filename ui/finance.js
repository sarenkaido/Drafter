/* Daftar finance tools */
(() => {
  const $ = s => document.querySelector(s);
  let ctx, active = 'installments', reminderTimer = null;
  const labels = { accounts:'حساب‌ها', installments:'اقساط', budgets:'بودجه‌بندی', checks:'چک‌ها', debts:'طلب و بدهی', assets:'دارایی‌ها' };
  const numericFields = ['total','count','paid','limit','amount','quantity','price','initialPrice','interestRate'];
  const fields = {
    installments:[['title','عنوان / بابت قسط'],['total','مبلغ اصل بدهی'],['interestMode','نوع محاسبه'],['interestRate','درصد سود کل'],['count','تعداد اقساط'],['paid','تعداد پرداخت‌شده'],['startDate','تاریخ شروع'],['interval','دوره پرداخت'],['due','سررسید بعدی']],
    budgets:[['categoryId','دسته‌بندی هزینه'],['limit','سقف بودجه ماهانه']],
    checks:[['title','شرح چک'],['amount','مبلغ'],['due','سررسید'],['kind','نوع چک'],['status','وضعیت']],
    debts:[['title','نام شخص / شرح'],['phone','شماره تماس'],['accountInfo','اطلاعات حساب / شبا'],['amount','مبلغ'],['due','سررسید'],['kind','نوع حساب'],['status','وضعیت']],
    assets:[['title','نام دارایی'],['quantity','مقدار'],['unit','واحد'],['initialPrice','قیمت خرید هر واحد'],['price','قیمت فعلی هر واحد']]
  };
  const arr = key => ctx.data[key] || (ctx.data[key] = []);
  const fa = n => new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(Number(n)||0);
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tauri = () => window.__TAURI__;
  async function invoke(command){const fn=tauri()?.core?.invoke;if(!fn)throw new Error('رابط بومی برنامه در دسترس نیست.');return fn(command);}
  function save(){ctx.persist();ctx.render();}
  function accounts(){return ctx.data.accounts||(ctx.data.accounts=[{id:'cash',name:'نقدی',bank:'',openingBalance:0}]);}
  function accountBalance(id){return Number(accounts().find(a=>a.id===id)?.openingBalance||0)+(ctx.data.transactions||[]).reduce((s,x)=>s+(x.type==='income'&&x.accountId===id?Number(x.amount):x.type==='expense'&&x.accountId===id?-Number(x.amount):x.type==='transfer'&&x.toAccountId===id?Number(x.amount):x.type==='transfer'&&x.fromAccountId===id?-Number(x.amount):0),0);}
  function mount(){
    const nav=$('.nav'); if(!nav || $('#view-finance')) return;
    const b=document.createElement('button');b.className='nav-item';b.dataset.view='finance';b.innerHTML='<span>▦</span><span>امور مالی</span>';nav.insertBefore(b,nav.querySelector('[data-view="settings"]'));
    const section=document.createElement('section');section.className='view';section.id='view-finance';
    section.innerHTML='<div class="card finance-shell"><div class="finance-heading"><div><span class="finance-eyebrow">DAFTAR FINANCE</span><h2>مدیریت مالی</h2><p class="muted">اقساط، بودجه‌ها، چک‌ها، حساب‌ها و دارایی‌ها در یک نگاه</p></div><span class="finance-local">ذخیره‌سازی محلی</span></div><div class="finance-overview" id="financeOverview"></div><div class="seg finance-tabs" id="financeTabs"></div><div id="financePanel" style="margin-top:18px"></div></div>';
    $('.main').appendChild(section);
    const lockScreen=document.createElement('div');lockScreen.id='financeLockScreen';lockScreen.innerHTML='<div class="card"><div class="finance-lock-mark">⌑</div><h2>دفتر قفل است</h2><p>برای ادامه، هویت خود را تأیید کنید.</p><button class="btn primary" id="financeBioUnlock" style="display:none">باز کردن با اثر انگشت / بیومتریک</button><button class="btn soft" id="financeHelloUnlock" style="display:none">ورود با Windows Hello</button><p id="financeHelloError" class="muted"></p><div class="muted" style="margin:8px 0">یا با رمز ورود ادامه دهید:</div><input id="financePinInput" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" placeholder="رمز عددی"><button class="btn primary" id="financeUnlock">باز کردن قفل</button><p id="financePinError" class="muted"></p></div>';document.body.appendChild(lockScreen);
    $('#financeUnlock').onclick=unlock;$('#financePinInput').addEventListener('keydown',e=>{if(e.key==='Enter')unlock();});
    initWindowsHello();initBiometricUnlock();
    b.onclick=()=>ctx.go('finance');
    Object.entries(labels).forEach(([k,v])=>{const x=document.createElement('button');x.dataset.tab=k;x.textContent=v;$('#financeTabs').appendChild(x);x.onclick=()=>show(k);});
  }
  function categoryOptions(selected=''){
    const cats=(ctx.data.categories||[]).filter(c=>c.type==='expense');
    return '<option value="">انتخاب دسته‌بندی</option>'+cats.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===selected?'selected':'')+'>'+esc(c.name)+'</option>').join('');
  }
  function inputFor(key,field,label,old){
    if(field==='categoryId')return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'" required>'+categoryOptions(old?.categoryId||'')+'</select></div>';
    if(field==='kind'){
      const opts=key==='checks'?[['in','دریافتی'],['out','پرداختی']]:[['receivable','طلب'],['payable','بدهی']];
      return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+((old?.[field]||opts[0][0])===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div>';
    }
    if(field==='interestMode'){
      const opts=[['none','بدون سود'],['flat','با سود ثابت']];
      return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+((old?.[field]||'none')===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div>';
    }
    if(field==='interval'){
      const opts=[['monthly','ماهانه'],['weekly','هفتگی'],['quarterly','سه‌ماهه']];
      return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+((old?.[field]||'monthly')===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div>';
    }
    if(field==='status'){
      const opts=key==='checks'?[['in_progress','در جریان'],['received','وصول شده'],['deposited','خوابیده در بانک'],['bounced','برگشت خورده'],['returned','مسترد شده']]:[['open','باز'],['settled','تسویه‌شده']];
      const selected=key==='checks'?(old?.[field]==='paid'?'received':old?.[field]==='open'?'in_progress':old?.[field]||'in_progress'):old?.[field]||'open';
      return '<div class="field"><label>'+esc(label)+'</label><select name="'+field+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+(selected===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div>';
    }
    const numeric=numericFields.includes(field),date=['due','startDate'].includes(field),value=old?.[field]??'';
    const optional=['phone','accountInfo','startDate','interestRate'];
    return '<div class="field"><label>'+esc(label)+'</label><input name="'+field+'" '+(numeric?'type="text" inputmode="decimal" data-number="1"':date?'type="date"':'type="text"')+' value="'+esc(value)+'" '+(optional.includes(field)?'':'required')+' /></div>';
  }
  function edit(key,id=null){
    const old=id?(key==='accounts'?accounts():arr(key)).find(x=>x.id===id):null,modal=document.createElement('div');modal.className='overlay open';modal.style.zIndex='1000';
    const inputs=key==='accounts'?'<div class="field"><label>نام حساب</label><input name="name" required maxlength="60" value="'+esc(old?.name||'')+'"></div><div class="field"><label>بانک / مؤسسه</label><input name="bank" maxlength="60" value="'+esc(old?.bank||'')+'"></div><div class="field"><label>موجودی اولیه</label><input name="openingBalance" type="number" step="any" value="'+esc(old?.openingBalance??0)+'"></div>':fields[key].map(([f,l])=>inputFor(key,f,l,old)).join('');
    modal.innerHTML='<div class="modal small-modal finance-editor"><div class="modal-head"><div><span class="finance-eyebrow">DAFTAR FINANCE</span><h3>'+(old?'ویرایش':'افزودن')+' '+labels[key]+'</h3></div><button class="icon-btn" data-x>×</button></div><form id="financeEditor"><div class="finance-form-grid">'+inputs+'</div><div class="modal-foot"><button type="button" class="btn soft" data-x>انصراف</button><button class="btn primary" type="submit">ذخیره تغییرات</button></div></form></div>';
    document.body.appendChild(modal);const close=()=>modal.remove();modal.querySelectorAll('[data-x]').forEach(b=>b.onclick=close);modal.addEventListener('mousedown',e=>{if(e.target===modal)close();});
    modal.querySelectorAll('[data-number]').forEach(el=>{const format=()=>{const n=Number(el.value.replace(/,/g,''));if(el.value.trim()!==''&&Number.isFinite(n))el.value=new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n);};format();el.addEventListener('focus',()=>{el.value=el.value.replace(/,/g,'');});el.addEventListener('blur',format);});
    modal.querySelector('form').onsubmit=e=>{
      e.preventDefault();const vals={};const keys=key==='accounts'?['name','bank','openingBalance']:fields[key].map(([f])=>f);for(const f of keys){const el=modal.querySelector('[name="'+f+'"]');const raw=el.value.trim().replace(/,/g,'');vals[f]=f==='openingBalance'||numericFields.includes(f)?(raw===''?0:Number(raw)):raw;}
      if(Object.entries(vals).some(([k,v])=>numericFields.includes(k)&&(!Number.isFinite(v)||v<0))){alert('مقادیر عددی باید معتبر و غیرمنفی باشند.');return;}
      if(key==='accounts'&&(!vals.name.trim()||!Number.isFinite(vals.openingBalance)||Math.abs(vals.openingBalance)>1e15)){alert('اطلاعات حساب معتبر نیست.');return;}
      if(key==='budgets'&&!vals.categoryId){alert('برای بودجه حتماً یک دسته‌بندی انتخاب کنید.');return;}
      if(key==='installments'&&(vals.paid>vals.count)){alert('تعداد اقساط پرداخت‌شده نمی‌تواند بیشتر از کل اقساط باشد.');return;}
      if(key==='installments'&&vals.interestMode==='none')vals.interestRate=0;
      if(key==='installments'&&vals.interestMode==='flat'&&vals.interestRate<=0){alert('برای اقساط سوددار، درصد سود را وارد کنید.');return;}
      if(old)Object.assign(old,vals);else (key==='accounts'?accounts():arr(key)).push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),...vals});
      save();close();show(key);
    };
    modal.querySelector('input,select')?.focus();
  }
  function add(key){edit(key);}
  function transferEditor(){const rows=accounts();if(rows.length<2)return;const m=document.createElement('div');m.className='overlay open';m.style.zIndex='1000';m.innerHTML='<div class="modal small-modal"><div class="modal-head"><h3>انتقال وجه</h3><button class="icon-btn" data-x>×</button></div><form><div class="field"><label>از حساب</label><select name="from">'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></div><div class="field"><label>به حساب</label><select name="to">'+rows.map((x,i)=>'<option value="'+esc(x.id)+'" '+(i===1?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></div><div class="field"><label>مبلغ</label><input name="amount" type="number" min="0.01" step="any" required></div><div class="field"><label>تاریخ</label><input name="date" type="date" value="'+localDay()+'" required></div><div class="field"><label>توضیح</label><input name="note" maxlength="200"></div><div class="modal-foot"><button type="button" class="btn soft" data-x>انصراف</button><button class="btn primary">ثبت انتقال</button></div></form></div>';document.body.appendChild(m);const close=()=>m.remove();m.querySelectorAll('[data-x]').forEach(b=>b.onclick=close);m.querySelector('form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),from=fd.get('from'),to=fd.get('to'),amount=Number(fd.get('amount'));if(from===to||!Number.isFinite(amount)||amount<=0){alert('حساب مبدأ و مقصد باید متفاوت و مبلغ معتبر باشد.');return;}ctx.data.transactions.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),type:'transfer',amount,categoryId:'',accountId:'',fromAccountId:from,toAccountId:to,date:String(fd.get('date')),note:String(fd.get('note')||''),createdAt:Date.now()});save();close();show('accounts');};}
  function remove(key,id){if(!confirm('این مورد حذف شود؟'))return;ctx.data[key]=arr(key).filter(x=>x.id!==id);save();show(key);}
  function assetResult(x){
    const qty=Number(x.quantity)||0,now=Number(x.price)||0,buy=Number(x.initialPrice)||0,value=qty*now,gain=buy>0?(now-buy)*qty:null,pct=buy>0?(now/buy-1)*100:null;
    return '<div class="asset-result"><div><span>ارزش فعلی</span><strong>'+fa(value)+'</strong></div><div><span>سود / زیان</span><strong class="'+(gain===null?'':gain>=0?'positive':'negative')+'">'+(gain===null?'قیمت خرید ثبت نشده':(gain>=0?'+':'')+fa(gain))+'</strong></div><div><span>بازده</span><strong class="'+(pct===null?'':pct>=0?'positive':'negative')+'">'+(pct===null?'—':(pct>=0?'+':'')+fa(pct)+'٪')+'</strong></div></div>';
  }
  function recordsView(key){
    if(key==='accounts'){const rows=accounts();return '<div class="finance-record-grid">'+rows.map(x=>'<article class="finance-record"><div class="finance-record-head"><div><h4>'+esc(x.name)+'</h4><small>'+esc(x.bank||'حساب شخصی')+'</small></div><span class="finance-record-icon">🏦</span></div><div class="finance-record-details"><div><span>موجودی اولیه</span><b>'+fa(x.openingBalance)+'</b></div><div><span>موجودی فعلی</span><b>'+fa(accountBalance(x.id))+'</b></div></div><div class="finance-record-actions"><button class="btn soft" data-edit="'+esc(x.id)+'">ویرایش</button><button class="btn danger" data-del="'+esc(x.id)+'" '+(rows.length===1?'disabled':'')+'>حذف</button></div></article>').join('')+'</div><div class="finance-panel-head" style="margin-top:18px"><div><h3>انتقال وجه بین حساب‌ها</h3><p class="muted">انتقال‌ها درآمد یا هزینه محسوب نمی‌شوند.</p></div><button class="btn primary" id="newTransfer" '+(rows.length<2?'disabled':'')+'>＋ انتقال وجه</button></div><div id="transferHistory">'+(ctx.data.transactions||[]).filter(x=>x.type==='transfer').sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(x=>'<div class="reminder-row"><div><b>'+esc(rows.find(a=>a.id===x.fromAccountId)?.name||'حساب حذف‌شده')+' ← '+esc(rows.find(a=>a.id===x.toAccountId)?.name||'حساب حذف‌شده')+'</b><small>'+esc(x.date)+' · '+esc(x.note||'انتقال وجه')+'</small></div><strong>'+fa(x.amount)+'</strong><button class="btn danger" data-transfer-del="'+esc(x.id)+'">حذف</button></div>').join('')+'</div>';}
    const rows=arr(key);if(!rows.length)return '<div class="finance-empty"><span>◇</span><b>هنوز موردی ثبت نشده است</b><p>برای شروع، اولین مورد را اضافه کنید.</p></div>';
    return '<div class="finance-record-grid">'+rows.map(x=>{
      const title=key==='budgets'?(ctx.data.categories.find(c=>c.id===x.categoryId)?.name||'دسته حذف‌شده'):x.title;
      const statusLabels={open:'باز',paid:'پرداخت‌شده',settled:'تسویه‌شده',in_progress:'در جریان',received:'وصول شده',deposited:'خوابیده در بانک',bounced:'برگشت خورده',returned:'مسترد شده'};
      let details=fields[key].filter(([f])=>!['title','categoryId'].includes(f)).map(([f,l])=>'<div><span>'+esc(l)+'</span><b>'+esc(f==='due'||f==='startDate'?x[f]||'—':f==='kind'?(x[f]==='in'?'دریافتی':x[f]==='out'?'پرداختی':x[f]==='receivable'?'طلب':'بدهی'):f==='status'?(statusLabels[x[f]]||x[f]||'—'):f==='interestMode'?(x[f]==='flat'?'با سود ثابت':'بدون سود'):f==='interval'?({monthly:'ماهانه',weekly:'هفتگی',quarterly:'سه‌ماهه'}[x[f]]||'ماهانه'):f==='phone'||f==='accountInfo'?x[f]||'—':x[f]??'—')+'</b></div>').join('');
      if(key==='installments'){
        const principal=Number(x.total)||0,rate=x.interestMode==='flat'?(Number(x.interestRate)||0):0,interest=principal*rate/100,payable=principal+interest,per=Number(x.count)>0?payable/Number(x.count):0;
        details+='<div><span>مبلغ کل با سود</span><b>'+fa(payable)+'</b></div><div><span>مبلغ هر قسط</span><b>'+fa(per)+'</b></div><div><span>سود کل</span><b>'+fa(interest)+'</b></div>';
      }
      let extra='';
      if(key==='assets')extra=assetResult(x);
      if(key==='budgets'){
        const spent=(ctx.data.transactions||[]).filter(t=>t.type==='expense'&&t.categoryId===x.categoryId).reduce((s,t)=>s+Number(t.amount),0),limit=Number(x.limit)||0,p=limit?Math.min(100,spent/limit*100):0;
        extra='<div class="budget-progress"><div><span>هزینه‌شده</span><b>'+fa(spent)+' / '+fa(limit)+'</b></div><div class="progress-track"><i style="width:'+p+'%"></i></div><small>'+fa(limit-spent)+' مانده بودجه</small></div>';
      }
      return '<article class="finance-record"><div class="finance-record-head"><div><h4>'+esc(title||'بدون عنوان')+'</h4><small>'+esc(key==='budgets'?'بودجه دسته‌بندی‌شده':labels[key])+'</small></div><span class="finance-record-icon">'+(key==='assets'?'◇':key==='budgets'?'◫':key==='checks'?'▤':key==='debts'?'⇄':'◷')+'</span></div><div class="finance-record-details">'+details+'</div>'+extra+'<div class="finance-record-actions"><button class="btn soft" data-edit="'+esc(x.id)+'">ویرایش</button><button class="btn danger" data-del="'+esc(x.id)+'">حذف</button></div></article>';
    }).join('')+'</div>';
  }
  function reminders(){
    const today=new Date();today.setHours(0,0,0,0);
    const all=[...arr('installments').map(x=>({...x,kindLabel:'قسط'})),...arr('checks').filter(x=>!['received','returned','paid'].includes(x.status)).map(x=>({...x,kindLabel:'چک'})),...arr('debts').filter(x=>x.status!=='settled').map(x=>({...x,kindLabel:'طلب/بدهی'}))];
    return all.filter(x=>x.due).map(x=>{const d=new Date(x.due+'T00:00:00'),days=Math.ceil((d-today)/86400000);return {...x,days};}).filter(x=>x.days>=0&&x.days<=30).sort((a,b)=>a.days-b.days);
  }
  function renderOverview(){
    const el=$('#financeOverview');if(!el)return;
    const assets=arr('assets').reduce((s,x)=>s+Number(x.quantity||0)*Number(x.price||0),0);
    const open=arr('checks').filter(x=>!['received','returned','paid'].includes(x.status)).length+arr('debts').filter(x=>x.status!=='settled').length;
    const total=accounts().reduce((s,a)=>s+accountBalance(a.id),0);
    el.innerHTML=[['موجودی حساب‌ها',fa(total)],['حساب‌ها',accounts().length],['اقساط فعال',arr('installments').length],['چک و حساب باز',open]].map(([a,b])=>'<div class="finance-stat"><span>'+a+'</span><strong>'+b+'</strong></div>').join('');
  }
  function show(key){
    active=key;$('#financeTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.tab===key));
    const panel=$('#financePanel');panel.innerHTML='<div class="finance-panel-head"><div><h3>'+labels[key]+'</h3><p class="muted">'+(key==='assets'?'قیمت خرید و قیمت روز را ثبت کنید تا سود و زیان محاسبه شود.':key==='budgets'?'هر بودجه به یک دسته هزینه متصل است.':'اطلاعات را ثبت کنید و هر زمان خواستید ویرایش کنید.')+'</p></div><button class="btn primary" id="financeAdd">＋ افزودن</button></div>'+recordsView(key);
    $('#financeAdd').onclick=()=>add(key);
    $('#newTransfer')?.addEventListener('click',transferEditor);
    panel.querySelectorAll('[data-transfer-del]').forEach(b=>b.onclick=()=>{if(confirm('این انتقال حذف شود؟')){ctx.data.transactions=ctx.data.transactions.filter(x=>x.id!==b.dataset.transferDel);save();show('accounts');}});
    panel.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(key,b.dataset.edit));
    panel.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(key==='accounts'){if(accounts().length<=1)return;const account=accounts().find(x=>x.id===b.dataset.del);if(!account)return;if((ctx.data.transactions||[]).some(x=>x.accountId===b.dataset.del||x.fromAccountId===b.dataset.del||x.toAccountId===b.dataset.del)){alert('این حساب تراکنش دارد؛ ابتدا تراکنش‌های مرتبط را منتقل یا حذف کنید.');return;}const ok=await ctx.confirm('حذف حساب','آیا مطمئن هستید حساب «'+account.name+'» حذف شود؟',[{label:'انصراف',value:false},{label:'حذف حساب',value:true,cls:'danger'}]);if(!ok)return;ctx.data.accounts=accounts().filter(x=>x.id!==b.dataset.del);save();show('accounts');}else remove(key,b.dataset.del);});
    renderOverview();
  }
  const isWindows=/Windows/i.test(navigator.userAgent);
  async function initWindowsHello(){
    const button=$('#financeHelloUnlock');if(!button||!isWindows)return;
    try{if(await invoke('windows_hello_available')){button.style.display='inline-flex';button.onclick=async()=>{button.disabled=true;$('#financeHelloError').textContent='در انتظار تأیید Windows Hello…';try{if(await invoke('windows_hello_verify'))unlockSuccess();else $('#financeHelloError').textContent='تأیید انجام نشد؛ با رمز ورود ادامه دهید.';}catch(e){$('#financeHelloError').textContent='Windows Hello در دسترس نیست.';}finally{button.disabled=false;}};}}catch(e){}
  }
  async function initBiometricUnlock(){
    const button=$('#financeBioUnlock');if(!button)return;
    try{const available=await invoke('biometric_available');if(available&&ctx.data.settings.biometricEnabled){button.style.display='inline-flex';button.onclick=async()=>{button.disabled=true;$('#financeHelloError').textContent='در انتظار تأیید بیومتریک…';try{if(await invoke('biometric_verify'))unlockSuccess();else $('#financeHelloError').textContent='تأیید انجام نشد؛ با رمز ادامه دهید.';}catch(e){$('#financeHelloError').textContent='بیومتریک ناموفق بود؛ با رمز ادامه دهید.';}finally{button.disabled=false;}};}}catch(e){}
  }
  function unlockSuccess(){$('#financeLockScreen').classList.remove('visible');$('#financePinError').textContent='';$('#financeHelloError').textContent='';}
  async function verifyPin(pin){
    const s=ctx.data.settings;if(!s.pinHash||!/^\d{4,12}$/.test(pin))return false;
    const salt=new Uint8Array(s.pinSalt.split(',').map(Number)),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']),bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},key,256);
    return Array.from(new Uint8Array(bits)).join(',')===s.pinHash;
  }
  async function lock(){if(!ctx.data.settings.pinHash){alert('ابتدا رمز برنامه را تنظیم کنید.');return;}$('#financeLockScreen').classList.add('visible');$('#financePinInput').value='';$('#financePinInput').focus();initBiometricUnlock();}
  async function unlock(){if(await verifyPin($('#financePinInput').value))unlockSuccess();else{$('#financePinError').textContent='رمز اشتباه است.';$('#financePinInput').value='';}}
  function compareVersions(a,b){const x=String(a).replace(/^v/,'').split('.').map(Number),y=String(b).replace(/^v/,'').split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d;}return 0;}
  async function checkForUpdates(){
    const status=$('#updateStatus'),button=$('#checkUpdate');if(button)button.disabled=true;if(status)status.textContent='در حال بررسی نسخه منتشرشده…';
    try{const response=await fetch('https://api.github.com/repos/sarenkaido/drafter/releases/latest',{headers:{Accept:'application/vnd.github+json'}});if(!response.ok)throw new Error('HTTP '+response.status);const release=await response.json(),latest=String(release.tag_name||'').replace(/^v/,'');const current='1.5.0';
      if(!/^\d+\.\d+\.\d+$/.test(latest))throw new Error('نسخه نامعتبر');
      if(compareVersions(latest,current)>0){if(status)status.textContent='نسخه جدید '+latest+' منتشر شده است.';let link=$('#openLatestRelease');if(!link){link=document.createElement('a');link.id='openLatestRelease';link.className='btn soft';link.textContent='دریافت نسخه جدید';status?.parentElement?.appendChild(link);}link.href=release.html_url||'https://github.com/sarenkaido/drafter/releases/latest';link.target='_blank';link.rel='noopener noreferrer';}
      else if(status)status.textContent='برنامه به‌روز است. نسخه فعلی: '+current;
    }catch(e){if(status)status.textContent='بررسی به‌روزرسانی ناموفق بود. اتصال اینترنت را بررسی کنید.';let link=$('#openLatestRelease');if(!link){link=document.createElement('a');link.id='openLatestRelease';link.className='btn soft';link.textContent='صفحه انتشارها';status?.parentElement?.appendChild(link);}link.href='https://github.com/sarenkaido/drafter/releases/latest';link.target='_blank';link.rel='noopener noreferrer';}
    finally{if(button)button.disabled=false;}
  }
  function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
  async function sendReminder(item){
    const api=tauri()?.notification;
    if(api){const granted=await api.isPermissionGranted();if(!granted)throw new Error('اجازه اعلان داده نشده است؛ از تنظیمات فعال‌سازی اعلان را دوباره انجام دهید.');api.sendNotification({title:'یادآوری دفتر',body:item.kindLabel+' · '+item.title+' · '+item.due});return;}
    if('Notification'in window&&Notification.permission==='granted'){new Notification('یادآوری دفتر',{body:item.kindLabel+' · '+item.title+' · '+item.due});return;}
    throw new Error('اعلان سیستم در این دستگاه در دسترس نیست.');
  }
  async function notifyDueItems(){
    if(localStorage.getItem('daftar-reminders-enabled')!=='1')return;
    const today=localDay();
    for(const item of reminders().filter(x=>x.days<=3)){
      const key='daftar-notified:'+today+':'+item.id;if(localStorage.getItem(key))continue;
      try{await sendReminder(item);localStorage.setItem(key,'1');}catch(e){console.warn('Daftar reminder:',e);break;}
    }
  }
  async function enableNotifications(){
    const api=tauri()?.notification;
    try{
      if(api){let granted=await api.isPermissionGranted();if(!granted)granted=(await api.requestPermission())==='granted';if(!granted)throw new Error('اجازه اعلان داده نشد.');}
      else if('Notification'in window){const p=await Notification.requestPermission();if(p!=='granted')throw new Error('اجازه اعلان داده نشد.');}
      else throw new Error('اعلان سیستم در این دستگاه پشتیبانی نمی‌شود.');
      localStorage.setItem('daftar-reminders-enabled','1');$('#reminderStatus').textContent='یادآوری‌ها فعال هستند؛ اعلان سررسیدهای سه روز آینده نمایش داده می‌شود.';await notifyDueItems();
    }catch(e){$('#reminderStatus').textContent=String(e.message||e);}
  }
  async function configureBiometric(){
    const status=$('#biometricStatus');status.textContent='در حال بررسی حسگر…';
    try{const available=await invoke('biometric_available');if(!available){status.textContent='حسگر بیومتریک در این دستگاه در دسترس نیست.';return;}
      await invoke('biometric_verify');ctx.data.settings.biometricEnabled=true;save();status.textContent='ورود بیومتریک فعال شد؛ رمز عددی همچنان به‌عنوان راه جایگزین باقی می‌ماند.';initBiometricUnlock();
    }catch(e){status.textContent='فعال‌سازی بیومتریک لغو شد یا در دسترس نیست. رمز عددی همچنان فعال است.';}
  }
  function renderSettingsTools(){
    const reminderHost=$('#settingsReminders');if(reminderHost){const items=reminders();reminderHost.innerHTML=items.length?items.map(x=>'<div class="reminder-row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.kindLabel)+' · '+esc(x.due)+'</small></div><strong>'+(x.days===0?'امروز':fa(x.days)+' روز دیگر')+'</strong></div>').join(''):'<p class="muted">سررسیدی در ۳۰ روز آینده وجود ندارد.</p>';}
    const status=$('#reminderStatus');if(status&&localStorage.getItem('daftar-reminders-enabled')==='1')status.textContent='یادآوری‌ها فعال هستند.';
  }
  function mountSettingsTools(){
    const host=$('#financeSettingsTools');if(!host||host.dataset.ready)return;host.dataset.ready='1';
    host.innerHTML='<div class="card settings-tool-card"><div class="card-head"><div><h3>امنیت و قفل برنامه</h3><p class="muted small">رمز عددی هش‌شده و ورود بیومتریک دستگاه</p></div><span class="settings-tool-icon">⌑</span></div><div class="settings-tool-actions"><button class="btn primary" id="pinSet">تنظیم / تغییر رمز</button><button class="btn soft" id="pinLock">قفل همین حالا</button><button class="btn danger" id="pinRemove">حذف رمز</button><button class="btn soft" id="biometricEnable">فعال‌سازی بیومتریک</button><button class="btn soft" id="biometricDisable">غیرفعال‌سازی بیومتریک</button></div><p class="muted small" id="biometricStatus"></p><div id="windowsHelloSettings"></div></div><div class="card settings-tool-card"><div class="card-head"><div><h3>یادآوری سررسیدها</h3><p class="muted small">اقساط، چک‌ها و طلب/بدهی‌های نزدیک</p></div><span class="settings-tool-icon">◷</span></div><div id="settingsReminders"></div><div class="settings-tool-actions"><button class="btn primary" id="notifyEnable">فعال‌سازی اعلان‌های سیستم</button></div><p class="muted small" id="reminderStatus"></p></div><div class="card settings-tool-card"><div class="card-head"><div><h3>به‌روزرسانی برنامه</h3><p class="muted small">بررسی آخرین نسخه منتشرشده در GitHub</p></div><span class="settings-tool-icon">↻</span></div><p class="muted small" id="updateStatus">برای بررسی نسخه جدید به اینترنت نیاز است.</p><div class="settings-tool-actions"><button class="btn primary" id="checkUpdate">بررسی نسخه جدید</button></div></div>';
    setupWindowsHelloSettings();
    $('#pinSet').onclick=async()=>{const pin=prompt('رمز عددی حداقل ۴ رقمی را وارد کنید:');if(!pin)return;if(!/^\d{4,12}$/.test(pin)){alert('رمز باید ۴ تا ۱۲ رقم باشد.');return;}const salt=crypto.getRandomValues(new Uint8Array(16)),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']),bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},key,256);ctx.data.settings.pinSalt=Array.from(salt).join(',');ctx.data.settings.pinHash=Array.from(new Uint8Array(bits)).join(',');save();alert('رمز تنظیم شد.');};
    $('#pinLock').onclick=()=>lock();
    $('#pinRemove').onclick=()=>{if(!ctx.data.settings.pinHash)return alert('رمزی تنظیم نشده است.');if(confirm('رمز برنامه حذف شود؟')){delete ctx.data.settings.pinHash;delete ctx.data.settings.pinSalt;ctx.data.settings.biometricEnabled=false;save();alert('رمز و ورود بیومتریک حذف شدند.');}};
    $('#biometricEnable').onclick=configureBiometric;
    $('#biometricDisable').onclick=()=>{ctx.data.settings.biometricEnabled=false;save();$('#biometricStatus').textContent='ورود بیومتریک غیرفعال شد؛ رمز عددی همچنان قابل استفاده است.';};
    $('#notifyEnable').onclick=enableNotifications;
    $('#checkUpdate').onclick=checkForUpdates;
    renderSettingsTools();
  }
  async function setupWindowsHelloSettings(){
    const host=$('#windowsHelloSettings');if(!host||!isWindows)return;
    try{const available=await invoke('windows_hello_available');host.innerHTML=available?'<p class="muted small">Windows Hello روی این دستگاه آماده است.</p><button class="btn soft" id="helloTest">آزمایش Windows Hello</button><p class="muted small" id="helloTestStatus"></p>':'<p class="muted small">Windows Hello در این دستگاه در دسترس نیست؛ رمز عددی قابل استفاده است.</p>';
      $('#helloTest')?.addEventListener('click',async()=>{const s=$('#helloTestStatus');s.textContent='در انتظار تأیید…';try{s.textContent=(await invoke('windows_hello_verify'))?'تأیید موفق بود.':'تأیید لغو شد.';}catch(e){s.textContent='خطا در اجرای Windows Hello.';}});
    }catch(e){host.innerHTML='<p class="muted small">امکان بررسی Windows Hello وجود ندارد.</p>';}
  }
  function render(){
    renderOverview();
    if(ctx.view==='settings'){renderSettingsTools();return;}
    show(active);notifyDueItems();
  }
  function init(context){
    ctx=context;accounts();mount();mountSettingsTools();renderOverview();notifyDueItems();
    if(!reminderTimer)reminderTimer=setInterval(notifyDueItems,30*60*1000);
  }
  window.DaftarFinance={init,render};
})();