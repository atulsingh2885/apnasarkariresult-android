// Client-safe Supabase settings copied from the supplied website project.
const SUPABASE_URL = 'https://wtrkarrqtjrrhqyzdmzw.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_fw1euVSQWQ8Q7Av8O2aYDQ_63ut8OYe';
const cards = document.getElementById('cards');
const statusEl = document.getElementById('status');
const titleEl = document.getElementById('listTitle');
let activeCategory = null;
let allRows = [];
const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

function safeLink(parent,label,value){
  if(!value)return;
  try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol))return;
    const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;parent.append(a);
  }catch(e){}
}
function render(){
  const q=document.getElementById('search').value.trim().toLowerCase();
  const rows=allRows.filter(r=>(!activeCategory||r.category===activeCategory)&&
    [r.title,r.description,r.category,r.important_date].filter(Boolean).join(' ').toLowerCase().includes(q));
  cards.replaceChildren();
  rows.forEach(r=>{
    const el=document.createElement('article');el.className='job';
    const tag=document.createElement('span');tag.className='pill';tag.textContent=r.category||'Update';
    const h=document.createElement('h3');h.textContent=r.title||'बिना शीर्षक';
    const p=document.createElement('p');p.textContent=r.description||'अधिक जानकारी के लिए आधिकारिक लिंक देखें।';
    el.append(tag,h,p);
    safeLink(el,'Notification देखें →',r.notification_url);
    safeLink(el,'Official Website →',r.official_url||r.url);
    if(r.important_date){const d=document.createElement('p');d.textContent='महत्वपूर्ण तारीख: '+r.important_date;el.append(d)}
    cards.append(el);
  });
  statusEl.textContent=rows.length?`${rows.length} अपडेट मिलीं`:'अभी इस श्रेणी में कोई प्रकाशित अपडेट उपलब्ध नहीं है।';
  titleEl.textContent=activeCategory||'Latest Updates';
}
async function load(){
  if(!client){statusEl.textContent='Supabase लाइब्रेरी लोड नहीं हुई। इंटरनेट जाँचें।';return}
  try{
    const {data,error}=await client.from('updates').select('id,category,title,description,url,notification_url,official_url,important_date,status,created_at').eq('status','published').order('created_at',{ascending:false});
    if(error)throw error;allRows=data||[];render();
  }catch(e){statusEl.textContent='अपडेट लोड नहीं हुई: '+(e.message||'बाद में कोशिश करें।')}
}
document.getElementById('search').addEventListener('input',render);
document.querySelectorAll('[data-cat]').forEach(b=>b.addEventListener('click',()=>{activeCategory=b.dataset.cat;render();window.scrollTo({top:document.querySelector('.updates').offsetTop-65,behavior:'smooth'})}));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.view;if(v==='tests'){document.querySelector('.tests').scrollIntoView({behavior:'smooth'});return}if(v==='home'){activeCategory=null;render();window.scrollTo({top:0,behavior:'smooth'})}if(v==='saved')alert('Saved Updates सुविधा अगले चरण में जोड़ी जाएगी।')}));
document.getElementById('practiceBtn').addEventListener('click',()=>alert('Practice Test अगले चरण में जोड़ा जाएगा।'));
document.getElementById('liveBtn').addEventListener('click',()=>alert('Scheduled Live Test अगले चरण में जोड़ा जाएगा।'));
document.getElementById('notifyBtn').addEventListener('click',()=>alert('Push Notifications को Firebase सेटअप के बाद सक्रिय करेंगे।'));
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
load();