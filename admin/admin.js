const $=id=>document.getElementById(id);
const form=$('project-form'),list=$('project-list'),feedback=$('feedback');
let projects=[],filter='all',slugTouched=false;
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusName=status=>({draft:'Bozza',active:'Progetti attivi',upcoming:'In arrivo'}[status]||'Bozza');
function message(text,type=''){feedback.textContent=text;feedback.className=`feedback ${type}`}
function setStatus(status){const pill=$('editor-status');pill.textContent=statusName(status).toUpperCase();pill.className=`status-pill ${status}`;$('withdraw').hidden=!$('project-id').value||status==='draft'}
function renderList(){
  const visible=projects.filter(p=>filter==='all'||p.status===filter);
  $('total-count').textContent=projects.length;$('active-count').textContent=projects.filter(p=>p.status==='active').length;$('upcoming-count').textContent=projects.filter(p=>p.status==='upcoming').length;
  if(!visible.length){list.innerHTML=`<p class="empty">${projects.length?'Nessun progetto in questa sezione.':'Non ci sono ancora progetti salvati.'}</p>`;return}
  list.innerHTML=visible.map(p=>`<div class="project-row ${p.id===$('project-id').value?'selected':''}" role="button" tabindex="0" data-id="${escapeHTML(p.id)}"><div class="thumb">${p.cover?`<img class="thumb" src="${escapeHTML(p.cover)}" alt="">`:'✦'}</div><div class="row-copy"><strong>${escapeHTML(p.title)}</strong><small>${escapeHTML(p.category||p.slug)}</small></div><span class="status-pill ${escapeHTML(p.status)}">${escapeHTML(statusName(p.status))}</span></div>`).join('');
  list.querySelectorAll('.project-row').forEach(row=>{const open=()=>editProject(projects.find(p=>p.id===row.dataset.id));row.addEventListener('click',open);row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}})});
}
async function request(path,options={}){
  const response=await fetch(path,{...options,headers:{accept:'application/json','content-type':'application/json',...(options.headers||{})}});
  const body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||`Richiesta non riuscita (${response.status}).`);return body;
}
async function refresh(){try{projects=await request('/api/admin/projects');renderList()}catch(error){list.innerHTML=`<p class="empty">${escapeHTML(error.message)}<br>Verifica la configurazione di Cloudflare Access e del database.</p>`;message(error.message,'error')}}
function clearCover(){ $('cover-data').value='';$('cover-type').value='';$('cover-preview').innerHTML='<span>ANTEPRIMA</span>'; }
function newProject(){form.reset();$('project-id').value='';$('editor-title').textContent='Nuovo progetto';$('publish-status').value='active';slugTouched=false;clearCover();setStatus('draft');message('');renderList();}
function editProject(p){if(!p)return;form.reset();$('project-id').value=p.id;$('title').value=p.title;$('slug').value=p.slug;$('category').value=p.category||'';$('url').value=p.url||'';$('description').value=p.description||'';$('publish-status').value=p.status==='upcoming'?'upcoming':'active';$('editor-title').textContent='Modifica progetto';slugTouched=true;clearCover();if(p.cover){$('cover-preview').innerHTML=`<img src="${escapeHTML(p.cover)}" alt="Copertina attuale"><span>ANTEPRIMA</span>`}setStatus(p.status);message('');renderList();document.querySelector('.editor-panel').scrollIntoView({behavior:'smooth',block:'start'})}
function formData(){return {title:$('title').value.trim(),slug:$('slug').value.trim().toLowerCase(),category:$('category').value.trim(),url:$('url').value.trim(),description:$('description').value.trim(),sort_order:projects.find(p=>p.id===$('project-id').value)?.sort_order||0,cover_data:$('cover-data').value||null,cover_type:$('cover-type').value||null}}
async function saveDraft(){
  if(!form.reportValidity())return;
  const id=$('project-id').value;const payload=formData();
  if(!id){const result=await request('/api/admin/projects',{method:'POST',body:JSON.stringify(payload)});$('project-id').value=result.id}
  else await request(`/api/admin/projects/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(payload)});
  setStatus('draft');$('editor-title').textContent='Modifica progetto';message('Bozza salvata. Non è visibile sul sito pubblico.','success');await refresh();
}
async function publish(){
  if(!form.reportValidity())return;
  const id=$('project-id').value;const payload=formData();
  if(!id){const created=await request('/api/admin/projects',{method:'POST',body:JSON.stringify(payload)});$('project-id').value=created.id}
  else await request(`/api/admin/projects/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(payload)});
  const status=$('publish-status').value;await request(`/api/admin/projects/${encodeURIComponent($('project-id').value)}`,{method:'PATCH',body:JSON.stringify({status})});
  setStatus(status);$('editor-title').textContent='Modifica progetto';message(`Pubblicato in “${statusName(status)}”.`,'success');await refresh();
}
async function withdraw(){const id=$('project-id').value;if(!id)return;await request(`/api/admin/projects/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify({status:'draft'})});setStatus('draft');message('Progetto ritirato e conservato come bozza.','success');await refresh()}
$('title').addEventListener('input',()=>{if(!slugTouched)$('slug').value=$('title').value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')});$('slug').addEventListener('input',()=>slugTouched=true);
$('cover').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){message('Scegli un file JPG, PNG o WebP.','error');event.target.value='';return}
  try{
    const bitmap=await createImageBitmap(file);const targetW=1200,targetH=675,scale=Math.max(targetW/bitmap.width,targetH/bitmap.height),width=Math.round(bitmap.width*scale),height=Math.round(bitmap.height*scale),canvas=document.createElement('canvas');canvas.width=targetW;canvas.height=targetH;
    canvas.getContext('2d').drawImage(bitmap,(targetW-width)/2,(targetH-height)/2,width,height);bitmap.close();
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Impossibile elaborare questa immagine.')),'image/webp',.82));
    if(blob.size>850000)throw new Error('L’immagine è ancora troppo grande. Prova con una copertina più piccola.');
    const reader=new FileReader();reader.onload=()=>{$('cover-data').value=reader.result;$('cover-type').value=blob.type;$('cover-preview').innerHTML=`<img src="${reader.result}" alt="Anteprima copertina"><span>ANTEPRIMA</span>`;message('Copertina pronta: ritaglio 16:9 adattato alla scheda.','success')};reader.readAsDataURL(blob);
  }catch(error){message(error.message,'error');event.target.value=''}
});
form.addEventListener('submit',event=>{event.preventDefault();saveDraft().catch(error=>message(error.message,'error'))});$('publish').addEventListener('click',()=>publish().catch(error=>message(error.message,'error')));$('withdraw').addEventListener('click',()=>withdraw().catch(error=>message(error.message,'error')));$('new-project').addEventListener('click',newProject);
document.querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.filter;document.querySelectorAll('.filter').forEach(item=>item.classList.toggle('active',item===button));renderList()}));
newProject();refresh();
