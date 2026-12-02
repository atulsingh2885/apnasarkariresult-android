// Client-safe Supabase settings. Never put a service_role/secret key in this app.
const SUPABASE_URL = 'https://wtrkarrqtjrrhqyzdmzw.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_fw1euVSQWQ8Q7Av8O2aYDQ_63ut8OYe';

const cards = document.getElementById('cards');
const statusEl = document.getElementById('status');
const titleEl = document.getElementById('listTitle');
const quizStatus = document.getElementById('quizStatus');
const quizList = document.getElementById('quizList');
const quizPlayer = document.getElementById('quizPlayer');
const resultPanel = document.getElementById('resultPanel');
const quizZone = document.getElementById('quizZone');
const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let activeCategory = null;
let allRows = [];
let activeQuizType = 'daily';
let currentQuiz = null;
let currentQuestions = [];
let answers = {};
let currentIndex = 0;
let timerHandle = null;
let secondsLeft = 0;
let quizSubmitted = false;
let savedQuizIds = readSavedQuizIds();
let currentView = 'home';


function readSavedQuizIds(){
  try{return JSON.parse(localStorage.getItem('asr_saved_quizzes')||'[]').filter(x=>typeof x==='string')}catch(e){return []}
}
function persistSavedQuizIds(){
  try{localStorage.setItem('asr_saved_quizzes',JSON.stringify(savedQuizIds))}catch(e){alert('इस फोन में Saved सूची सेव नहीं हो पाई।')}
}
function toggleSavedQuiz(q){
  const id=String(q.id);
  if(savedQuizIds.includes(id)) savedQuizIds=savedQuizIds.filter(x=>x!==id);
  else savedQuizIds.push(id);
  persistSavedQuizIds();
  if(currentView==='saved') loadSavedQuizzes();
  else loadQuizzes();
}
function makeQuizCard(q){
  const card=document.createElement('article');card.className='quiz-card';
  const top=document.createElement('div');top.className='quiz-card-top';
  const pill=document.createElement('span');pill.className='pill';pill.textContent=typeLabel(q.quiz_type);top.append(pill);
  const duration=document.createElement('span');duration.className='duration';duration.textContent=`${Number(q.duration_minutes)||20} मिनट`;top.append(duration);
  const h=document.createElement('h3');h.textContent=q.title||typeLabel(q.quiz_type);
  const meta=document.createElement('p');meta.className='quiz-card-meta';
  meta.textContent=q.quiz_type==='live'?(formatDate(q.start_at)||'Live Test'):(q.quiz_date?`तारीख: ${q.quiz_date}`:'अपनी तैयारी जाँचें');
  const actions=document.createElement('div');actions.className='quiz-card-actions';
  const btn=document.createElement('button');btn.className='primary-btn';btn.textContent='टेस्ट शुरू करें';btn.addEventListener('click',()=>startQuiz(q));
  const save=document.createElement('button');save.type='button';save.className='save-quiz-btn';
  const isSaved=savedQuizIds.includes(String(q.id));save.textContent=isSaved?'♥ Saved':'♡ Save';save.setAttribute('aria-pressed',String(isSaved));
  save.addEventListener('click',()=>toggleSavedQuiz(q));
  actions.append(btn,save);card.append(top,h,meta,actions);return card;
}
async function loadSavedQuizzes(){
  quizStatus.textContent='Saved टेस्ट लोड हो रहे हैं…';quizList.replaceChildren();
  if(!savedQuizIds.length){quizStatus.textContent='अभी कोई टेस्ट Saved नहीं है। टेस्ट कार्ड पर ♡ Save दबाएँ।';return}
  try{
    const {data,error}=await client.from('quizzes').select('id,title,quiz_type,quiz_date,start_at,end_at,duration_minutes,status,created_at').in('id',savedQuizIds).eq('status','published');
    if(error)throw error;
    const items=(data||[]).filter(q=>q.quiz_type==='practice'||quizIsAvailable(q));
    if(!items.length){quizStatus.textContent='आपके Saved टेस्ट अभी उपलब्ध नहीं हैं।';return}
    quizStatus.textContent=`${items.length} Saved टेस्ट`;items.forEach(q=>quizList.append(makeQuizCard(q)));
  }catch(e){quizStatus.textContent='Saved टेस्ट लोड नहीं हो पाए। इंटरनेट कनेक्शन जाँचें।';console.error(e)}
}

function safeLink(parent,label,value){
  if(!value)return;
  try{
    const u=new URL(value);
    if(!['https:','http:'].includes(u.protocol))return;
    const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;parent.append(a);
  }catch(e){}
}
function renderUpdates(){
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
async function loadUpdates(){
  if(!client){statusEl.textContent='Supabase लाइब्रेरी लोड नहीं हुई। इंटरनेट जाँचें।';return}
  try{
    const {data,error}=await client.from('updates').select('id,category,title,description,url,notification_url,official_url,important_date,status,created_at').eq('status','published').order('created_at',{ascending:false});
    if(error)throw error;allRows=data||[];renderUpdates();
  }catch(e){statusEl.textContent='अपडेट लोड नहीं हुई: '+(e.message||'बाद में कोशिश करें।')}
}
function typeLabel(type){return type==='daily'?'Daily Quiz':type==='practice'?'Practice Test':'Live Test'}
function quizIsAvailable(q){
  const now=Date.now();
  if(q.quiz_type==='live'){
    const start=q.start_at?new Date(q.start_at).getTime():0;
    const end=q.end_at?new Date(q.end_at).getTime():0;
    return (!start||now>=start)&&(!end||now<=end);
  }
  return true;
}
function formatDate(value){
  if(!value)return '';
  const d=new Date(value);
  return Number.isNaN(d.getTime())?'':d.toLocaleString('hi-IN',{dateStyle:'medium',timeStyle:'short'});
}
async function loadQuizzes(){
  if(!client){quizStatus.textContent='Supabase कनेक्शन उपलब्ध नहीं है।';return}
  quizStatus.textContent='क्विज़ लोड हो रहे हैं…';quizList.replaceChildren();
  try{
    const {data,error}=await client.from('quizzes')
      .select('id,title,quiz_type,quiz_date,start_at,end_at,duration_minutes,status,created_at')
      .eq('status','published').eq('quiz_type',activeQuizType)
      .order('created_at',{ascending:false});
    if(error)throw error;
    const items=(data||[]).filter(quizIsAvailable);
    if(!items.length){
      quizStatus.textContent=activeQuizType==='live'
        ?'अभी कोई Live Test उपलब्ध नहीं है। निर्धारित समय पर दोबारा देखें।'
        :'अभी कोई प्रकाशित '+typeLabel(activeQuizType)+' उपलब्ध नहीं है।';
      return;
    }
    quizStatus.textContent=`${items.length} टेस्ट उपलब्ध`;
    items.forEach(q=>{
      quizList.append(makeQuizCard(q));
    });
  }catch(e){
    quizStatus.textContent='क्विज़ लोड नहीं हो पाए। Supabase SQL और public read policies जाँचें।';
    console.error(e);
  }
}
function showPanel(panel){
  quizZone.classList.toggle('hidden',panel!=='list');
  quizPlayer.classList.toggle('hidden',panel!=='player');
  resultPanel.classList.toggle('hidden',panel!=='result');
}
async function startQuiz(q){
    if(q.quiz_type==='live' && !currentUser){
    previousAuthScreen='app';
    document.getElementById('appContent')?.classList.add('hidden');
    showAuthScreen('signin');
    alert('Live Test देने के लिए पहले Login करें।');
    return;
  }
  
  quizStatus.textContent='प्रश्न लोड हो रहे हैं…';
  try{
    const {data,error}=await client.from('quiz_questions')
      .select('id,question,options,sort_order,marks')
      .eq('quiz_id',q.id).order('sort_order',{ascending:true});
    if(error)throw error;
    if(!data||!data.length){quizStatus.textContent='इस टेस्ट में अभी प्रश्न उपलब्ध नहीं हैं।';return}
    currentQuiz=q;currentQuestions=data;answers={};currentIndex=0;quizSubmitted=false;
    document.getElementById('playerTitle').textContent=q.title||typeLabel(q.quiz_type);
    secondsLeft=Math.max(1,Number(q.duration_minutes)||20)*60;
    showPanel('player');renderQuestion();startTimer();
    window.scrollTo({top:0,behavior:'smooth'});
  }catch(e){
    quizStatus.textContent='प्रश्न लोड नहीं हुए। कृपया बाद में कोशिश करें।';
    console.error(e);
  }
}
function startTimer(){
  clearInterval(timerHandle);updateTimer();
  timerHandle=setInterval(()=>{
    secondsLeft--;updateTimer();
    if(secondsLeft<=0){clearInterval(timerHandle);submitQuiz(true)}
  },1000);
}
function updateTimer(){
  const m=Math.floor(secondsLeft/60),s=secondsLeft%60;
  const el=document.getElementById('quizTimer');
  el.textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  el.classList.toggle('urgent',secondsLeft<=60);
}
function renderQuestion(){
  const q=currentQuestions[currentIndex];
  if(!q)return;
  document.getElementById('questionText').textContent=q.question||'प्रश्न';
  document.getElementById('questionCount').textContent=`प्रश्न ${currentIndex+1} / ${currentQuestions.length}`;
  document.getElementById('answeredCount').textContent=`${Object.keys(answers).length} उत्तर दिए`;
  document.getElementById('progressBar').style.width=`${((currentIndex+1)/currentQuestions.length)*100}%`;
  const options=document.getElementById('optionsList');options.replaceChildren();
  const values=Array.isArray(q.options)?q.options:[];
  values.forEach((option,index)=>{
    const btn=document.createElement('button');btn.type='button';btn.className='option-btn';
    if(Number(answers[q.id])===index)btn.classList.add('selected');
    const letter=document.createElement('span');letter.className='option-letter';letter.textContent=String.fromCharCode(65+index);
    const txt=document.createElement('span');txt.className='option-text';txt.textContent=String(option);
    btn.append(letter,txt);btn.addEventListener('click',()=>{
      if(quizSubmitted)return;answers[q.id]=index;renderQuestion();
    });options.append(btn);
  });
  document.getElementById('prevQuestion').disabled=currentIndex===0;
  document.getElementById('nextQuestion').textContent=currentIndex===currentQuestions.length-1?'अंतिम प्रश्न':'अगला प्रश्न';
}
async function submitQuiz(auto=false){
  if(!currentQuiz||quizSubmitted)return;
  if(!auto&&!confirm('क्या आप टेस्ट सबमिट करना चाहते हैं?'))return;
  quizSubmitted=true;clearInterval(timerHandle);
  const submitBtn=document.getElementById('submitQuiz');submitBtn.disabled=true;submitBtn.textContent='जाँच हो रही है…';
  try{
    const {data,error}=await client.rpc('submit_asr_quiz',{p_quiz_id:currentQuiz.id,p_answers:answers});
    if(error)throw error;
    if(!data||data.error)throw new Error(data?.error||'परिणाम नहीं मिला');
    showResult(data);
  }catch(e){
    quizSubmitted=false;submitBtn.disabled=false;submitBtn.textContent='टेस्ट सबमिट करें';
    alert('परिणाम जाँच नहीं हो पाया। Supabase में submit_asr_quiz SQL function लागू करें और फिर कोशिश करें।');
    console.error(e);startTimer();
  }
}
function showResult(result){
  showPanel('result');
  const score=Number(result.score)||0,total=Number(result.total_marks)||0;
  document.getElementById('scoreValue').textContent=String(score);
  document.getElementById('scoreTotal').textContent=`/ ${total}`;
  document.getElementById('resultTitle').textContent='टेस्ट पूरा हुआ!';
  document.getElementById('scoreMessage').textContent=`${result.correct_count||0} सही · ${result.attempted_count||0} प्रयास · ${result.total_questions||currentQuestions.length} प्रश्न`;
  const review=document.getElementById('answerReview');review.replaceChildren();
  (result.details||[]).forEach((d,i)=>{
    const item=document.createElement('article');item.className='review-item';
    const h=document.createElement('h3');h.textContent=`${i+1}. ${d.question}`;
    const chosen=document.createElement('p');chosen.className=d.is_correct?'correct-text':'wrong-text';
    chosen.textContent=`आपका उत्तर: ${d.selected_option===null?'नहीं दिया':(d.options?.[d.selected_option]??'—')}`;
    const correct=document.createElement('p');correct.className='correct-text';
    correct.textContent=`सही उत्तर: ${d.options?.[d.correct_option]??'—'}`;
    const explanation=document.createElement('p');explanation.className='explanation';
    explanation.textContent=d.explanation||'इस प्रश्न की व्याख्या उपलब्ध नहीं है।';
    item.append(h,chosen,correct,explanation);review.append(item);
  });
  window.scrollTo({top:0,behavior:'smooth'});
}
document.getElementById('search').addEventListener('input',renderUpdates);
document.querySelectorAll('[data-cat]').forEach(b=>b.addEventListener('click',()=>{
  activeCategory=b.dataset.cat;renderUpdates();
  document.querySelector('.updates').scrollIntoView({behavior:'smooth'});
}));
function setMainView(view){
  currentView=view;
  const isHome=view==='home';
  const isSaved=view==='saved';
  document.body.classList.toggle('tests-page',view==='tests');
  document.body.classList.toggle('saved-page',isSaved);
  document.querySelectorAll('.home-only').forEach(el=>el.classList.toggle('hidden',!isHome));
  quizZone.classList.toggle('hidden',isHome);
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  document.getElementById('testPageTitle').textContent=isSaved?'Saved टेस्ट':'टेस्ट सेंटर';
  document.getElementById('testPageSubtitle').textContent=isSaved?'आपके सेव किए हुए टेस्ट':'अपनी तैयारी के अनुसार टेस्ट चुनें';
  document.querySelector('.quiz-heading').classList.toggle('hidden',isSaved);
  document.getElementById('quizTabs').classList.toggle('hidden',isSaved);
  if(isSaved){showPanel('list');loadSavedQuizzes();}
  else if(view==='tests'){
    showPanel('list');activeQuizType='practice';
    document.querySelectorAll('[data-quiz-type]').forEach(b=>b.classList.toggle('active',b.dataset.quizType===activeQuizType));
    loadQuizzes();
  }else{activeCategory=null;renderUpdates();}
  window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{
  const v=b.dataset.view;
  if(v==='tests'||v==='home'||v==='saved'){setMainView(v);return}
}));
document.getElementById('backHomeFromTests').addEventListener('click',()=>setMainView('home'));
document.querySelectorAll('[data-quiz-type]').forEach(b=>b.addEventListener('click',()=>{
  activeQuizType=b.dataset.quizType;
  document.querySelectorAll('[data-quiz-type]').forEach(x=>x.classList.toggle('active',x===b));
  loadQuizzes();
}));
document.getElementById('prevQuestion').addEventListener('click',()=>{if(currentIndex>0){currentIndex--;renderQuestion()}});
document.getElementById('nextQuestion').addEventListener('click',()=>{
  if(currentIndex<currentQuestions.length-1){currentIndex++;renderQuestion()}
  else document.getElementById('submitQuiz').scrollIntoView({behavior:'smooth',block:'center'});
});
document.getElementById('submitQuiz').addEventListener('click',()=>submitQuiz(false));
document.getElementById('backToQuizzes').addEventListener('click',()=>{
  if(confirm('टेस्ट छोड़कर वापस जाना चाहते हैं? आपका अभी तक का उत्तर सेव नहीं होगा।')){
    clearInterval(timerHandle);showPanel('list');loadQuizzes();
  }
});
document.getElementById('closeResult').addEventListener('click',()=>{
  showPanel('list');loadQuizzes();quizZone.scrollIntoView({behavior:'smooth'});
});
document.getElementById('homeBrand').addEventListener('click',e=>{e.preventDefault();showPanel('list');window.scrollTo({top:0,behavior:'smooth'})});
document.getElementById('notifyBtn').addEventListener('click',()=>alert('Push Notifications को Firebase सेटअप के बाद सक्रिय करेंगे।'));
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
loadUpdates();loadQuizzes();
// ===== AUTHENTICATION & STUDENT PROFILE =====

let currentUser = null;
let previousAuthScreen = 'welcome';

function showAuthScreen(screen){
  const screens = {
    welcome: 'authWelcome',
    signup: 'signUpPanel',
    signin: 'signInPanel',
    forgot: 'forgotPanel',
    profile: 'profilePanel'
  };

  Object.values(screens).forEach(id=>{
    document.getElementById(id)?.classList.add('hidden');
  });

  document.getElementById(screens[screen])?.classList.remove('hidden');
}

function showAppContent(){
  document.getElementById('appContent')?.classList.remove('hidden');
  showAuthScreen('welcome');
}

function updateAuthHeader(){
  const loggedIn = !!currentUser;

  document.getElementById('headerSignIn')?.classList.toggle('hidden',loggedIn);
  document.getElementById('headerSignUp')?.classList.toggle('hidden',loggedIn);
  document.getElementById('headerProfile')?.classList.toggle('hidden',!loggedIn);
}

async function updateAuthUI(user){
  currentUser = user || null;
  updateAuthHeader();

  const authScreens = [
    'authWelcome',
    'signUpPanel',
    'signInPanel',
    'forgotPanel',
    'profilePanel'
  ];

  authScreens.forEach(id=>{
    document.getElementById(id)?.classList.add('hidden');
  });

  if(currentUser){
    document.getElementById('appContent')?.classList.remove('hidden');
  }else{
    document.getElementById('appContent')?.classList.add('hidden');
    document.getElementById('authWelcome')?.classList.remove('hidden');
  }
}
  currentUser = user || null;
  updateAuthHeader();

  if(currentUser){
    document.getElementById('appContent')?.classList.remove('hidden');
    showAuthScreen('welcome');
  }else{
    document.getElementById('appContent')?.classList.add('hidden');
    showAuthScreen('welcome');
  }
}

async function loadStudentProfile(){
  if(!currentUser)return;

  document.getElementById('profileName').textContent =
    currentUser.user_metadata?.full_name || 'Student';

  document.getElementById('profileEmail').textContent =
    currentUser.email || '—';

  const history = document.getElementById('attemptHistory');
  history.replaceChildren();

  const {data,error} = await client
    .from('quiz_attempts')
    .select('id,score,total_marks,correct_count,total_questions,created_at,quizzes(title)')
    .order('created_at',{ascending:false});

  if(error){
    history.textContent='Attempt History लोड नहीं हो पाई।';
    console.error(error);
    return;
  }

  const attempts = data || [];

  document.getElementById('profileTotalTests').textContent =
    String(attempts.length);

  const totalScore = attempts.reduce((sum,item)=>
    sum + Number(item.score || 0),0);

  document.getElementById('profileTotalScore').textContent =
    String(totalScore);

  if(!attempts.length){
    history.textContent='अभी कोई टेस्ट Attempt नहीं किया गया है।';
    return;
  }

  attempts.forEach((item,index)=>{
    const card=document.createElement('div');
    card.className='attempt-item';

    const title=document.createElement('strong');
    title.textContent=item.quizzes?.title || 'Quiz Test';

    const score=document.createElement('p');
    score.textContent=`स्कोर: ${item.score} / ${item.total_marks}`;

    const date=document.createElement('p');
    date.textContent=new Date(item.created_at).toLocaleString('hi-IN');

    card.append(title,score,date);
    history.append(card);
  });
}

// Sign Up
document.getElementById('signUpForm')?.addEventListener('submit',async e=>{
  e.preventDefault();

  const name=document.getElementById('signUpName').value.trim();
  const email=document.getElementById('signUpEmail').value.trim();
  const password=document.getElementById('signUpPassword').value;

  if(!name || !email || !password){
    alert('सभी जानकारी भरें।');
    return;
  }

  const {data,error}=await client.auth.signUp({
    email,
    password,
    options:{data:{full_name:name}}
  });

  if(error){
    alert(error.message);
    return;
  }

  if(data.session){
    await updateAuthUI(data.user);
    alert('Sign Up सफल हुआ!');
  }else{
    alert('आपका अकाउंट बन गया है। Email पर आए verification link से पुष्टि करें, फिर Login करें।');
    showAuthScreen('signin');
  }
});

// Sign In
document.getElementById('signInForm')?.addEventListener('submit',async e=>{
  e.preventDefault();

  const email=document.getElementById('signInEmail').value.trim();
  const password=document.getElementById('signInPassword').value;

  const {data,error}=await client.auth.signInWithPassword({
    email,
    password
  });

  if(error){
    alert('Login नहीं हुआ: '+error.message);
    return;
  }

  await updateAuthUI(data.user);
  alert('Login सफल हुआ!');
});

// Forgot Password
document.getElementById('forgotForm')?.addEventListener('submit',async e=>{
  e.preventDefault();

  const email=document.getElementById('forgotEmail').value.trim();

  const {error}=await client.auth.resetPasswordForEmail(email,{
    redirectTo:window.location.origin+window.location.pathname
  });

  if(error){
    alert(error.message);
    return;
  }

  alert('Password reset link आपके Email पर भेज दिया गया है।');
  showAuthScreen('signin');
});

// Welcome buttons
document.getElementById('welcomeSignIn')?.addEventListener('click',()=>{
  previousAuthScreen='welcome';
  showAuthScreen('signin');
});

document.getElementById('welcomeSignUp')?.addEventListener('click',()=>{
  previousAuthScreen='welcome';
  showAuthScreen('signup');
});

document.getElementById('skipForNow')?.addEventListener('click',()=>{
  document.getElementById('appContent')?.classList.remove('hidden');
  showAuthScreen('welcome');
});

document.getElementById('headerSignIn')?.addEventListener('click',()=>{
  previousAuthScreen='app';
  document.getElementById('appContent')?.classList.add('hidden');
  showAuthScreen('signin');
});

document.getElementById('headerSignUp')?.addEventListener('click',()=>{
  previousAuthScreen='app';
  document.getElementById('appContent')?.classList.add('hidden');
  showAuthScreen('signup');
});

document.getElementById('headerProfile')?.addEventListener('click',async()=>{
  showAuthScreen('profile');
  await loadStudentProfile();
});

document.getElementById('goToSignIn')?.addEventListener('click',()=>showAuthScreen('signin'));
document.getElementById('goToSignUp')?.addEventListener('click',()=>showAuthScreen('signup'));
document.getElementById('forgotPassword')?.addEventListener('click',()=>showAuthScreen('forgot'));
document.getElementById('backToSignIn')?.addEventListener('click',()=>showAuthScreen('signin'));

document.getElementById('backFromSignUp')?.addEventListener('click',()=>{
  showAuthScreen(previousAuthScreen==='app'?'welcome':'welcome');
});

document.getElementById('backFromSignIn')?.addEventListener('click',()=>{
  if(previousAuthScreen==='app'){
    document.getElementById('appContent')?.classList.remove('hidden');
  }
  showAuthScreen('welcome');
});

document.getElementById('profileBack')?.addEventListener('click',()=>{
  document.getElementById('appContent')?.classList.remove('hidden');
  showAuthScreen('welcome');
});

// Logout
document.getElementById('logoutBtn')?.addEventListener('click',async()=>{
  if(!confirm('क्या आप Logout करना चाहते हैं?'))return;

  const {error}=await client.auth.signOut();

  if(error){
    alert(error.message);
    return;
  }

  await updateAuthUI(null);
  alert('Logout सफल हुआ।');
});

// Existing login session check
async function initializeAuthentication(){
  if(!client)return;

  const {data,error}=await client.auth.getSession();

  if(error)console.error(error);

  await updateAuthUI(data?.session?.user || null);

  client.auth.onAuthStateChange((event,session)=>{
    currentUser=session?.user || null;
    updateAuthHeader();
  });
}

initializeAuthentication();
