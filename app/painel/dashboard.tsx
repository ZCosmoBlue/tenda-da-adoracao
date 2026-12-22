'use client';
import {useEffect,useRef,useState} from 'react';
import PublicationLibrary from './publication-library';
import PhotoOrganizer from './photo-organizer';
import {useLocalDraft} from './use-local-draft';
import PublicationPreview from './publication-preview';
import {publicationChecklist} from '@/lib/publication-checklist';
import {uploadSequence} from '@/lib/upload-sequence';
import {duplicateEvent} from '@/lib/duplicate-event';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Button} from '@/components/ui/button';
import {Progress} from '@/components/ui/progress';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {Toaster} from '@/components/ui/sonner';
import {toast} from 'sonner';
import type {Entry,Photo} from '@/lib/models';


const fresh=(kind:'album'|'event'):Entry=>({id:'',kind,title:'',description:'',date:'',location:kind==='event'?'Rua Cartuana, 548 · Tiradentes, Porto Velho – RO':'',status:'draft',created_at:'',updated_at:'',photos:[]});
async function api<T=Record<string,string>>(url:string,options?:RequestInit):Promise<T>{const r=await fetch(url,options);let body;try{body=await r.json();}catch{throw Error('Não foi possível conectar. Tente novamente.');}if(!r.ok)throw Error((body as {error?:string}).error||'Não foi possível salvar.');return body as T;}
async function optimize(file:File):Promise<File>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Use imagens JPG, PNG ou WebP.');
 if(file.size>25*1024*1024)throw Error('Selecione uma foto menor que 25 MB.');
 const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Este navegador não conseguiu preparar a foto.');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Não foi possível preparar a foto.')),'image/jpeg',.86));return new File([blob],file.name.replace(/\.[^.]+$/,'.jpg'),{type:'image/jpeg'});}finally{bitmap.close();}
}
export default function Dashboard({userId}:{userId:string}){
 const [entries,setEntries]=useState<Entry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[editing,setEditing]=useState<Entry|null>(null),[busy,setBusy]=useState(false),[upload,setUpload]=useState<{done:number;total:number}|null>(null),[remove,setRemove]=useState<Photo[]|null>(null),[removeError,setRemoveError]=useState('');
 const [pending,setPending]=useState<File[]>([]),[previews,setPreviews]=useState<string[]>([]),[closeConfirm,setCloseConfirm]=useState(false);
 useEffect(()=>{const urls=pending.map(file=>URL.createObjectURL(file));let active=true;queueMicrotask(()=>{if(active)setPreviews(urls)});return()=>{active=false;urls.forEach(url=>URL.revokeObjectURL(url))};},[pending]);
 const draft=useLocalDraft(userId,editing,pending.length);
 const lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 async function refresh(){const rows:Entry[]=await api<Entry[]>('/api/entries?admin=1');setEntries(rows);return rows;}
 useEffect(()=>{let active=true;queueMicrotask(()=>{if(!active)return;refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));});return()=>{active=false;};},[]);
 useEffect(()=>{if(!editing)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[editing]);
 function choose(entry:Entry){setPending([]);setEditing({...entry,photos:[...entry.photos]});setError('');requestAnimationFrame(()=>{document.getElementById('title')?.focus({preventScroll:true});document.getElementById('editor')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});}
 function restoreDraft(){
  const saved=draft.recovery;if(!saved)return;
  const existing=saved.entry.id?entries.find(entry=>entry.id===saved.entry.id):null;
  if(saved.entry.id&&!existing){setError('A publicação original não está disponível. O rascunho foi mantido; atualize a lista antes de tentar novamente.');return;}
  if(existing&&existing.kind!==saved.entry.kind){setError('O tipo da publicação mudou. Descarte o rascunho local e reabra a publicação.');return;}
  if(existing&&existing.updated_at!==saved.entry.updated_at)toast.info('A publicação foi alterada no servidor. Confira os textos recuperados antes de salvar.');
  choose({...existing||fresh(saved.entry.kind),title:saved.entry.title,description:saved.entry.description,date:saved.entry.date,location:saved.entry.location});
  draft.dismiss();
  toast.info(saved.pendingCount?'Textos recuperados. Selecione novamente as fotos que ainda não tinham sido enviadas.':'Textos recuperados. Confira antes de salvar ou publicar.');
 }
 async function save(status:Entry['status'],close=false){
  if(!editing||lock.current||!formRef.current?.reportValidity())return;
  if(status==='published'){const missing=publicationChecklist(editing,pending.length).find(item=>!item.ready);if(missing){setError('Antes de publicar: '+missing.label.toLowerCase()+'.');document.getElementById(missing.field)?.focus();return;}}
  if(pending.length&&status!=='published'&&status!=='draft'){setError('Envie ou remova as fotos selecionadas antes de encerrar ou arquivar.');return;}
  lock.current=true;setBusy(true);setError('');
  try{let current={...editing};if(!current.id){const {id}=await api('/api/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,status:'draft'})});current={...current,id,status:'draft'};setEditing(current);}
   if(pending.length)current=await uploadPhotos(current,pending);
   await api('/api/entries/'+current.id+'/photos',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({photos:current.photos.map(({id,caption})=>({id,caption}))})});
   await api('/api/entries/'+current.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,status})});const rows=await refresh();const saved=rows.find(e=>e.id===current.id)||{...current,status};draft.clear(close?null:saved);setEditing(close?null:saved);toast.success(status==='published'?'Publicação disponível no site.':status==='ended'?'Evento encerrado.':status==='archived'?'Publicação retirada do site.':'Rascunho salvo.');
  }catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);setUpload(null);}
 }
 async function uploadPhotos(current:Entry,files:File[]){
  setUpload({done:0,total:files.length});
  try{await uploadSequence(files,async original=>{const file=await optimize(original);const body=new FormData();body.set('file',file);return api('/api/entries/'+current.id+'/photos',{method:'POST',body});},({id},done)=>{current={...current,photos:[...current.photos,{id,entry_id:current.id,caption:'',created_at:new Date().toISOString()}]};setEditing(current);setPending(files.slice(done));setUpload({done,total:files.length});});return current;}
  catch(e){throw Error((e as Error).message+' O processo foi interrompido. As fotos com envio confirmado foram mantidas; confira as restantes antes de tentar novamente.');}
 }
 async function addPhotos(files:File[]){
  if(!editing||!files.length||lock.current)return;if(!formRef.current?.reportValidity())return;
  if(editing.photos.length+files.length>40){setError('Cada álbum ou evento permite até 40 fotos.');return;}
  lock.current=true;setBusy(true);setError('');let current=editing;
  try{if(!current.id){const {id}=await api('/api/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,status:'draft'})});current={...current,id,status:'draft'};setEditing(current);}
   await uploadPhotos(current,files);await refresh();toast.success(current.status==='published'?'Fotos enviadas e disponíveis no site.':'Fotos enviadas. Confira antes de publicar.');
  }catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);setUpload(null);}

 }
 function requestRemoval(photos:Photo[]){setRemoveError('');setRemove(photos);}
 async function deletePhoto(){
  if(!remove?.length||busy||lock.current)return;
  lock.current=true;setBusy(true);setRemoveError('');let done=0;
  try{for(const photo of remove){await api('/api/photos/'+photo.id,{method:'DELETE'});done++;setEditing(entry=>entry?{...entry,photos:entry.photos.filter(item=>item.id!==photo.id)}:entry);setRemove(remove.slice(done));}setRemove(null);toast.success(done===1?'Foto removida.':done+' fotos removidas.');}
  catch(e){setRemoveError(`${done} foto(s) removida(s). ${(e as Error).message} As restantes continuam selecionadas; você pode tentar novamente ou cancelar.`);}
  finally{try{await refresh();}catch{setError('Não foi possível atualizar a lista. Confira o álbum antes de continuar.');}lock.current=false;setBusy(false);}
 }

 function field<K extends keyof Entry>(key:K,value:Entry[K]){setEditing(e=>e?{...e,[key]:value}:e);}
 function movePhoto(from:number,to:number){setEditing(entry=>{if(!entry)return entry;const photos=[...entry.photos];const [photo]=photos.splice(from,1);photos.splice(to,0,photo);return {...entry,photos};});}
 const localDate=editing?.date?new Date(new Date(editing.date).getTime()-4*60*60*1000).toISOString().slice(0,16):'';
 return <><Toaster/>{draft.recovery&&!editing&&<section className="draft-recovery" aria-label="Rascunho recuperável"><h2>Continuar de onde parou?</h2><p>Há um rascunho de {draft.recovery.entry.kind==='album'?'álbum':'evento'} neste dispositivo: <strong>{draft.recovery.entry.title||'Sem título'}</strong>.</p><p>Salvo em {new Date(draft.recovery.savedAt).toLocaleString('pt-BR',{timeZone:'America/Porto_Velho'})}. Apenas os textos serão recuperados; as fotos já enviadas serão carregadas do servidor.</p>{draft.recovery.pendingCount>0&&<p>Selecione novamente as {draft.recovery.pendingCount} foto(s) que ainda não tinham sido enviadas.</p>}<div><Button disabled={loading||busy||!!error} onClick={restoreDraft}>Continuar edição</Button><Button variant="outline" onClick={()=>{draft.clear();setError('');}}>Descartar rascunho local</Button></div></section>}{draft.message&&<p className="draft-save-status" role="status">{draft.message}</p>}<PublicationLibrary entries={entries} loading={loading} failed={!!error&&!editing} disabled={busy||!!editing||!!draft.recovery||!draft.ready} onEdit={choose} onDuplicate={entry=>{choose(duplicateEvent(entry));toast.info('Texto copiado. Confira a descrição, escolha a nova data e adicione a imagem de divulgação.');}} onCreate={kind=>choose(fresh(kind))}/>

 {error&&<div role="alert" className="notice error">{error} {!editing&&<button onClick={()=>{setError('');refresh().catch(e=>setError(e.message));}}>Tentar novamente</button>}</div>}
 {editing&&<section id="editor" className="editor publication-editor" aria-label="Edição de publicação"><div className="editor-heading"><div><span className="eyebrow">{editing.kind==='album'?'ÁLBUM DE FOTOS':'EVENTO ESPECIAL'}</span><h2>{editing.id?'Editar publicação':'Nova publicação'}</h2></div><Button variant="ghost" disabled={busy} onClick={()=>setCloseConfirm(true)}>Fechar edição</Button></div><form ref={formRef} onSubmit={e=>{e.preventDefault();void save(editing.status);}}><fieldset disabled={busy}><label htmlFor="title">Título</label><Input id="title" required maxLength={120} value={editing.title} onChange={e=>field('title',e.target.value)} placeholder={editing.kind==='album'?'Ex.: Culto da Família':'Ex.: Encontro de Famílias'}/><label htmlFor="description">Descrição</label><Textarea id="description" maxLength={3000} rows={4} value={editing.description} onChange={e=>field('description',e.target.value)} placeholder="Conte um pouco sobre este momento…"/>{editing.kind==='event'&&<div className="form-grid"><div><label htmlFor="date">Data e horário · Porto Velho</label><Input id="date" type="datetime-local" required value={localDate} onChange={e=>field('date',e.target.value?e.target.value+':00-04:00':'')}/></div><div><label htmlFor="location">Local</label><Input id="location" required maxLength={240} value={editing.location} onChange={e=>field('location',e.target.value)}/></div></div>}<div className="upload-area"><label htmlFor="photos">{editing.kind==='album'?'Adicionar fotos':'Adicionar imagem de divulgação'}</label><p>JPG, PNG ou WebP. Até 40 fotos. As imagens são ajustadas para carregar bem no celular.</p><Input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';if(editing.photos.length+pending.length+files.length>40){setError('Cada álbum ou evento permite até 40 fotos.');return;}if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>25*1024*1024)){setError('Escolha fotos JPG, PNG ou WebP de até 25 MB cada.');return;}setError('');setPending(old=>[...old,...files]);}}/></div>{pending.length>0&&<section className="pending-photos" aria-label="Fotos selecionadas"><h3>Confira antes de enviar</h3><p>{pending.length} foto(s) selecionada(s). Ainda não foram enviadas.{editing.status==='published'?' Ao enviar, ficarão visíveis no site.':''}</p><div className="photo-preview">{pending.map((file,i)=><div key={i}>{previews[i]&&<img src={previews[i]} alt={'Prévia: '+file.name}/>}<Button type="button" variant="outline" onClick={()=>setPending(old=>old.filter((_,index)=>index!==i))} aria-label={'Retirar '+file.name}>Retirar</Button></div>)}</div><Button type="button" onClick={()=>void addPhotos(pending)} disabled={busy}>Enviar {pending.length} foto(s)</Button></section>}{upload&&<div role="status"><p>Enviando {upload.done} de {upload.total} fotos…</p><Progress value={upload.done/upload.total*100}/></div>}<PhotoOrganizer photos={editing.photos} disabled={busy} onMove={movePhoto} onRemove={photo=>requestRemoval([photo])} onRemoveMany={requestRemoval} onCaption={(id,caption)=>setEditing(entry=>entry?{...entry,photos:entry.photos.map(photo=>photo.id===id?{...photo,caption}:photo)}:entry)}/><section className="publication-checklist" aria-label="Checklist antes de publicar"><h3>Antes de publicar</h3><ul>{publicationChecklist(editing,pending.length).map(item=><li key={item.label}><span aria-hidden="true">{item.ready?'✓':'○'}</span><span>{item.label}{item.ready?' — pronto':' — falta preencher'}</span>{!item.ready&&<Button type="button" variant="ghost" onClick={()=>document.getElementById(item.field)?.focus()}>Corrigir</Button>}</li>)}</ul>{pending.length>0&&<p>Ao publicar, enviaremos as {pending.length} foto(s) selecionada(s) primeiro. Se houver falha, a publicação será interrompida.{editing.status==='published'?' Como esta publicação já está no ar, cada foto enviada ficará visível imediatamente.':''}</p>}</section><div className="editor-actions" aria-label="Salvar publicação"><PublicationPreview entry={editing} pendingUrls={previews} disabled={busy}/><Button type="button" onClick={()=>save('published',true)} disabled={busy}>{busy?(upload?'Enviando fotos…':'Salvando…'):pending.length?'Enviar e publicar':editing.status==='published'?'Salvar e publicar':'Publicar no site'}</Button><Button type="button" variant="outline" onClick={()=>save('draft')}>{pending.length?'Enviar e salvar rascunho':'Salvar rascunho'}</Button>{editing.id&&editing.kind==='event'&&<Button type="button" variant="outline" onClick={()=>save('ended',true)}>Encerrar evento</Button>}{editing.id&&<Button type="button" variant="ghost" onClick={()=>save('archived',true)}>Arquivar</Button>}</div><p className="editor-hint">A primeira foto é a capa. Salve para aplicar a ordem e as legendas. Rascunhos e publicações arquivadas ficam visíveis apenas neste painel.</p></fieldset></form></section>}
 <AlertDialog open={closeConfirm} onOpenChange={setCloseConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Fechar edição?</AlertDialogTitle><AlertDialogDescription>Alterações de texto não salvas, o rascunho automático deste dispositivo e fotos ainda não enviadas serão descartados. As fotos já enviadas serão mantidas.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Continuar editando</AlertDialogCancel><AlertDialogAction onClick={()=>{draft.clear();setPending([]);setEditing(null);setError('');}}>Fechar edição</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <AlertDialog open={!!remove} onOpenChange={v=>{if(!v&&!busy)setRemove(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remover {remove?.length??0} foto(s)?</AlertDialogTitle><AlertDialogDescription>As fotos selecionadas serão retiradas imediatamente do álbum e do site. Para recuperá-las, será necessário enviá-las novamente. Esta ação não depende de salvar a publicação.{remove?.some(photo=>photo.id===editing?.photos[0]?.id)?' A capa está selecionada: a primeira foto restante será a nova capa.':''}</AlertDialogDescription>{removeError&&<p role="alert" className="notice error">{removeError}</p>}</AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();void deletePhoto();}}>{busy?'Removendo…':'Confirmar remoção'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}

