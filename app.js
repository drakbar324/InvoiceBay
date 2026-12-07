const $=id=>document.getElementById(id);
// Adds currency + custom tax rate controls if the page does not already have them
if(!$('currency')){
  const h=[...document.querySelectorAll('.form h2')].find(x=>x.textContent==='Invoice details');
  h.insertAdjacentHTML('afterend','<label for="currency">Currency</label><select id="currency"><option value="GBP">£ British pound (GBP)</option><option value="EUR">€ Euro (EUR)</option><option value="USD">$ US dollar (USD)</option></select>');
  const v=$('vatRate');
  v.previousElementSibling.textContent='Tax / VAT rate';
  v.innerHTML='<option value="0">No tax (0%)</option><option value="5">Reduced rate (5%)</option><option value="20">Standard rate (20%)</option><option value="other">Other rate…</option>';
  v.insertAdjacentHTML('afterend','<input id="vatOther" type="number" min="0" max="100" step="0.1" placeholder="Rate %" style="display:none;margin-top:6px">');
  document.querySelector('.heads span:nth-child(3)').id='priceHead';
  document.querySelector('label[for="vatNo"]').textContent='VAT / tax number (optional)';
}
const LOC={GBP:'en-GB',EUR:'en-IE',USD:'en-US'};
const SYM={GBP:'£',EUR:'€',USD:'$'};
const money=n=>new Intl.NumberFormat(LOC[$('currency').value]||'en-GB',{style:'currency',currency:$('currency').value||'GBP'}).format(n||0);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nl=s=>esc(s).replace(/\n/g,'<br>');
const fmtD=v=>v?new Date(v+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'';
const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);

const saved=['fromName','fromAddr','fromContact','vatNo','notes','currency'];
const fields=[...saved,'toName','toAddr','invNo','invDate','dueDate','vatRate'];
const P=window.PRESET||{};
let items=(P.items||[{d:'',q:1,p:0}]).map(x=>({...x}));
let logo='';

// load saved business details (storage may be unavailable)
try{
  const s=JSON.parse(localStorage.getItem('invoicebay')||'{}');
  saved.forEach(k=>{if(s[k])$(k).value=s[k]});
  logo=s.logo||'';
}catch(e){}

if(P.notes&&!$('notes').value)$('notes').value=P.notes;
const today=new Date(),due=new Date();due.setDate(due.getDate()+14);
$('invDate').value=iso(today);
$('dueDate').value=iso(due);

function persist(){
  try{
    const o={logo};saved.forEach(k=>o[k]=$(k).value);
    localStorage.setItem('invoicebay',JSON.stringify(o));
  }catch(e){}
}

function rows(){
  $('rows').innerHTML=items.map((it,i)=>
    `<div class="row">
      <input data-i="${i}" data-k="d" placeholder="e.g. Labour, 3 hours" value="${esc(it.d)}">
      <input data-i="${i}" data-k="q" type="number" min="0" step="any" value="${it.q}">
      <input data-i="${i}" data-k="p" type="number" min="0" step="0.01" value="${it.p}">
      <button type="button" data-del="${i}" aria-label="Remove item">×</button>
    </div>`).join('');
}

function render(){
  const cur=$('currency').value||'GBP';
  const taxName=cur==='USD'?'Sales tax':'VAT';
  const idName=cur==='USD'?'Tax ID':'VAT No';
  const other=$('vatRate').value==='other';
  $('vatOther').style.display=other?'block':'none';
  $('priceHead').textContent='Price ('+SYM[cur]+')';
  const rate=other?(parseFloat($('vatOther').value)||0):(parseFloat($('vatRate').value)||0);
  const sub=items.reduce((a,it)=>a+it.q*it.p,0);
  const vat=sub*rate/100,total=sub+vat;
  const body=items.filter(it=>it.d||it.p).map(it=>
    `<tr><td>${esc(it.d)}</td><td class="r">${it.q}</td><td class="r">${money(it.p)}</td><td class="r">${money(it.q*it.p)}</td></tr>`).join('')
    ||'<tr><td colspan="4" style="color:#9ca3af">Add your first item…</td></tr>';
  $('paper').innerHTML=`
    <div class="p-head">
      <div>${logo?`<img src="${logo}" alt="Logo">`:`<b style="font-size:1.1rem">${esc($('fromName').value)}</b>`}</div>
      <div class="meta"><h3>INVOICE</h3>
        <div><b>${esc($('invNo').value)}</b></div>
        <div>Date: ${fmtD($('invDate').value)}</div>
        <div>Due: ${fmtD($('dueDate').value)}</div>
      </div>
    </div>
    <div class="parties">
      <div><h4>From</h4>${logo?`<b>${esc($('fromName').value)}</b><br>`:''}${nl($('fromAddr').value)}<br>${esc($('fromContact').value)}${$('vatNo').value?`<br>${idName}: ${esc($('vatNo').value)}`:''}</div>
      <div><h4>Bill to</h4><b>${esc($('toName').value)}</b><br>${nl($('toAddr').value)}</div>
    </div>
    <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${body}</tbody></table>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(sub)}</span></div>
      ${rate?`<div><span>${taxName} (${rate}%)</span><span>${money(vat)}</span></div>`:''}
      <div class="grand"><span>Total due</span><span>${money(total)}</span></div>
    </div>
    ${$('notes').value?`<div class="notes"><h4>Payment details &amp; notes</h4>${nl($('notes').value)}</div>`:''}`;
}

// events
$('form').addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.k){
    const it=items[+t.dataset.i];
    it[t.dataset.k]=t.dataset.k==='d'?t.value:(parseFloat(t.value)||0);
  }
  if(saved.includes(t.id))persist();
  render();
});
$('rows').addEventListener('click',e=>{
  const i=e.target.dataset.del;
  if(i===undefined)return;
  items.splice(+i,1);
  if(!items.length)items.push({d:'',q:1,p:0});
  rows();render();
});
$('add').onclick=()=>{items.push({d:'',q:1,p:0});rows();render()};
$('logo').onchange=e=>{
  const f=e.target.files[0];
  if(!f)return;
  if(f.size>500000){alert('Please choose a logo under 500 KB.');e.target.value='';return}
  const r=new FileReader();
  r.onload=()=>{logo=r.result;persist();render()};
  r.readAsDataURL(f);
};
$('dl').onclick=()=>window.print();

// nicer PDF filename
let oldTitle=document.title;
window.onbeforeprint=()=>{oldTitle=document.title;document.title='Invoice-'+($('invNo').value||'draft')};
window.onafterprint=()=>{document.title=oldTitle};

rows();render();

// ---- Trade picker: lets visitors choose their own trade ----
(function(){
  const T={
    general:[''],
    electrician:['Labour (hours)','Materials (cable, fittings)','Testing and certification'],
    plumber:['Call-out fee','Labour (hours)','Parts and materials'],
    builder:['Labour (days)','Materials','Skip hire / waste removal'],
    painter:['Labour (days)','Paint and materials','Preparation / sanding'],
    cleaner:['Cleaning (hours)','Cleaning supplies','Deep clean (one-off)'],
    gardener:['Gardening work (hours)','Plants and materials','Waste removal'],
    photographer:['Photography session','Editing and retouching','Travel expenses'],
    freelancer:['Project work / hours','Expenses','Revision round'],
    tutor:['Lessons (hours)','Teaching materials','Travel']
  };
  const names={general:'General / other',electrician:'Electrician',plumber:'Plumber',builder:'Builder',painter:'Painter & decorator',cleaner:'Cleaner',gardener:'Gardener',photographer:'Photographer',freelancer:'Freelancer (design, writing, IT)',tutor:'Tutor'};
  const opts=Object.keys(T).map(k=>'<option value="'+k+'">'+names[k]+'</option>').join('');
  $('form').insertAdjacentHTML('afterbegin','<div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:10px 12px;margin-bottom:6px"><label for="trade" style="margin-top:0;color:#0b5a54;font-weight:600">What do you do? Starter items will change to suit you.</label><select id="trade">'+opts+'</select></div>');
  const m=location.pathname.match(/(electrician|plumber|freelancer)/);
  if(m)$('trade').value=m[1];
  let prev=$('trade').value;
  $('trade').addEventListener('change',()=>{
    if(items.some(it=>it.p>0)&&!confirm('Replace your current items with starter items for this trade?')){
      $('trade').value=prev;return;
    }
    prev=$('trade').value;
    items=T[prev].map(d=>({d:d,q:1,p:0}));
    if(!$('notes').value)$('notes').value='Payment due within 14 days. Bank transfer to: Account name / Sort code / Account number';
    rows();render();
  });
})();
