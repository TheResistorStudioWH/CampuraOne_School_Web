import { translateUi } from "../localization.js"
import { lazy, Suspense, useState, useRef } from 'react'
import FileImport from './FileImport.jsx'
import { useSchoolDemo } from '../demo/DemoContext.jsx'
import { emptyTarget, noticeStatus, scopeKey, scopeLabel } from '../demo/schoolDemo.js'
import { formatDate, localDateTime, zonedDateTimeToISO } from '../config/runtime.js'

const MarkdownPreviewContent = lazy(() => import('./MarkdownPreview.jsx').catch(() => ({
  default: ({ children }) => <pre className="demo-markdown">{children}</pre>,
})))

function MarkdownPreview({ children }) {
  if (!children) return null
  return (
    <Suspense fallback={<p role="status">{translateUi("正在加载预览…")}</p>}>
      <MarkdownPreviewContent>{children}</MarkdownPreviewContent>
    </Suspense>
  )
}

const labels = { active:translateUi("已发布"), scheduled:translateUi("待发布"), expired:translateUi("已结束"), revoked:translateUi("已撤回") }
export default function NoticeDemoPanel({ type, setType, filter, setFilter, showToast }) {
  const {state,execute,findStudents,history,runtime} = useSchoolDemo()
  const titleInput = useRef(null)
  const directory=state.directory
  const [students,setStudents]=useState([]),[queryBy,setQueryBy]=useState('studentNumber'),[searching,setSearching]=useState(false)
  const [imported,setImported]=useState(null)
  const [editID,setEditID]=useState(null)
  const [content,setContent]=useState('')
  const [publishMode,setPublishMode]=useState('now')
  const [targetMode,setTargetMode]=useState('all')
  const [targetValue,setTargetValue]=useState('')
  const [studentQuery,setStudentQuery]=useState('')
  const [historyID,setHistoryID]=useState(null)
  const [formKey,setFormKey]=useState(0)
  const [preservedTarget,setPreservedTarget]=useState(null)
  const editing=state.announcements.find(n=>n.announceID===editID)
  async function search(){setSearching(true);try{setStudents(await findStudents(studentQuery,queryBy))}catch(e){showToast(e.message,'warning')}finally{setSearching(false)}}
  function reset() {setPreservedTarget(null);setImported(null);setStudents([]);setEditID(null);setContent('');setTargetMode('all');setTargetValue('');setPublishMode('now');setFormKey(v=>v+1)}
  function edit(n) {
    window.requestAnimationFrame(() => {
      titleInput.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
    setEditID(n.announceID);setType(n.type);setContent(n.content);setPublishMode(noticeStatus(n)==='scheduled'?'scheduled':'now');setFormKey(v=>v+1)
    const t=n.target;setPreservedTarget(t)
    if(t.allSchool){setTargetMode('all');setTargetValue('')}
    else if(t.classScopes.length){setTargetMode('class');setTargetValue(scopeKey(t.classScopes[0]))}
    else if(t.departmentIDs.length){setTargetMode('department');setTargetValue(String(t.departmentIDs[0]))}
    else if(t.compoundIDs.length){setTargetMode('compound');setTargetValue(String(t.compoundIDs[0]))}
    else {setTargetMode('student');setTargetValue(String(t.studentIDs[0]));setStudentQuery('');setStudents(t.studentIDs.map(studentID=>({studentID,studentName:translateUi("已选学生"),studentNumber:studentID})))}
  }
  async function submit(e) {
    e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));let target=emptyTarget()
    if(targetMode!=='all') {
      target.allSchool=false
      if(targetMode==='class') target.classScopes=directory.classes.filter(s=>scopeKey(s)===targetValue)
      else target[{compound:'compoundIDs',department:'departmentIDs',student:'studentIDs'}[targetMode]]=targetValue?[Number(targetValue)]:[]
    }
    if(preservedTarget)target=preservedTarget
    try { await execute('announcements',editing?'PATCH':'POST',{...(editing?{id:editID,version:editing.version}:{}),title:f.title,content,type,publishMode,startTime:publishMode==='scheduled'?zonedDateTimeToISO(f.startTime,runtime):undefined,endTime:zonedDateTimeToISO(f.endTime,runtime),target});showToast(editing?translateUi("通知已更新。"):translateUi("通知已发布。"));reset() } catch(error){showToast(error.message,'warning')}
  }
  async function revoke(n) {try{await execute('announcements','POST',{action:'revoke',id:n.announceID,version:n.version});if(editID===n.announceID)reset();showToast(translateUi("通知已撤回，历史记录保留。"))}catch(error){showToast(error.message,'warning')}}
  async function openHistory(id){if(historyID===id){setHistoryID(null);return}try{await history('announcements',id);setHistoryID(id)}catch(e){showToast(e.message,'warning')}}
  const localTime=value=>localDateTime(value,runtime)
  const records = state.announcements.filter(n => filter === 'all' || noticeStatus(n) === filter)
  return <article className="notice-operation-card">
    <div className="operation-card-head"><h2>{editing?translateUi("编辑通知"):translateUi("发布通知")}</h2>{editing&&<button className="quiet-action" onClick={reset}>{translateUi("取消编辑")}</button>}</div>
    <form key={formKey} onSubmit={submit}>
      <div className="info-card notice-editor">
        <h3>{translateUi("通知内容")}</h3>
        <div className="form-grid"><label className="full-row">{translateUi("标题")}<input ref={titleInput} name="title" required maxLength={200} defaultValue={editing?.title} placeholder={translateUi("填写通知标题")} /></label>
        {type===2&&<div className="full-row"><FileImport kind="notice" label={translateUi("导入 Word、PDF 或 Markdown")} onReady={setImported} onClear={()=>setImported(null)} preview={result=><div className="import-preview"><MarkdownPreview>{result.markdown}</MarkdownPreview></div>} />{imported&&<div className="import-actions"><button type="button" className="quiet-action" onClick={()=>{setContent(imported.markdown);setImported(null)}}>{translateUi("替换正文")}</button><button type="button" className="quiet-action" onClick={()=>{setContent(value=>value+(value?'\n\n':'')+imported.markdown);setImported(null)}}>{translateUi("追加到正文")}</button></div>}</div>}
        <label className="full-row">{type===2?translateUi("Markdown 正文"):translateUi("正文")}<textarea placeholder={translateUi("输入通知正文")} required value={content} onChange={e=>setContent(e.target.value)} rows={type===2?12:7} maxLength={100000} /></label>
      </div>
      {type===2&&<MarkdownPreview>{content}</MarkdownPreview>}
      </div>
      <div className="info-card notice-settings">
        <h3>{translateUi("发布设置")}</h3>
        <section className="notice-form-column"><label>{translateUi("通知类型")}<select value={type} onChange={e=>setType(Number(e.target.value))}><option value={0}>{translateUi("日常短通知")}</option><option value={1}>{translateUi("紧急短通知")}</option><option value={2}>{translateUi("重要通知 · Markdown")}</option></select></label></section>
        <section className="notice-form-column"><label>{translateUi("发布方式")}<select value={publishMode} onChange={e=>setPublishMode(e.target.value)}><option value="now">{translateUi("立即发布")}</option><option value="scheduled">{translateUi("定时发布")}</option></select></label>{publishMode==='scheduled'&&<label>{translateUi("开始时间")}<input name="startTime" required type="datetime-local" defaultValue={localTime(editing?.startTime)} /></label>}<label>{translateUi("结束时间")}<input name="endTime" required type="datetime-local" defaultValue={localTime(editing?.endTime)} /></label></section>
        <section className="notice-form-column">{preservedTarget&&<p className="demo-callout">{translateUi("保留原通知的全部接收范围。重新选择范围后才会替换。")}</p>}<label>{translateUi("接收范围")}<select value={targetMode} onChange={e=>{setPreservedTarget(null);setTargetMode(e.target.value);setTargetValue('')}}><option value="all">{translateUi("全校")}</option><option value="compound">{translateUi("校区")}</option><option value="department">{translateUi("院系")}</option><option value="class">{translateUi("班级")}</option><option value="student">{translateUi("指定学生")}</option></select></label>
          {targetMode!=='all'&&targetMode!=='student'&&<label>{translateUi("选择接收范围")}<select required value={targetValue} onChange={e=>{setPreservedTarget(null);setTargetValue(e.target.value)}}><option value="">{translateUi("请选择")}</option>{targetMode==='class'?directory.classes.map(s=><option key={scopeKey(s)} value={scopeKey(s)}>{scopeLabel(s,directory)}</option>):(targetMode==='compound'?directory.compounds:directory.departments).map(s=><option key={s.compoundID+(s.departmentID||0)} value={targetMode==='compound'?s.compoundID:s.departmentID}>{s.compoundName||s.departmentName}</option>)}</select></label>}
          {targetMode==='student'&&<><label>{translateUi("查询方式")}<select value={queryBy} onChange={e=>{setQueryBy(e.target.value);setStudents([]);setTargetValue('')}}><option value="studentNumber">{translateUi("完整学号")}</option><option value="name">{translateUi("姓名")}</option></select></label><label>{translateUi("查找学生")}<input value={studentQuery} onChange={e=>{setStudentQuery(e.target.value);setTargetValue('');setStudents([])}} placeholder={translateUi("输入查询内容")} /></label><button type="button" className="quiet-action" disabled={searching||!studentQuery} onClick={search}>{searching?translateUi("正在查找…"):translateUi("查找学生")}</button><label>{translateUi("选择学生")}<select required value={targetValue} onChange={e=>{setPreservedTarget(null);setTargetValue(e.target.value)}}><option value="">{translateUi("请选择查询结果")}</option>{students.map(s=><option key={s.studentID} value={s.studentID}>{s.studentName} · {s.studentNumber}</option>)}</select></label></>}
        </section>
        <button className="primary-action" type="submit">{editing?translateUi("保存更改"):translateUi("发布通知")}</button>
      </div>
    </form>
    <section className="info-card demo-history-section" tabIndex={-1}><div className="section-title"><h3>{translateUi("通知记录")}</h3><select aria-label={translateUi("通知状态")} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{translateUi("全部状态")}</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
      <div className="demo-record-list">{!records.length && <p className="overview-empty">{translateUi('没有符合条件的通知')}</p>}{records.map(n=><div key={n.announceID}><div><strong>{n.title}</strong><small>{labels[noticeStatus(n)]} · {[translateUi("日常"),translateUi("紧急"),translateUi("重要")][n.type]}{" " + translateUi("· 版本") + " "}{n.version}</small></div><div className="demo-row-actions"><button type="button" onClick={()=>openHistory(n.announceID)}>{translateUi("历史")}</button><button disabled={Boolean(n.revokedAt)} onClick={()=>edit(n)}>{translateUi("编辑")}</button><button disabled={Boolean(n.revokedAt)} onClick={()=>revoke(n)}>{translateUi("撤回")}</button></div></div>)}</div>
      {historyID&&<div className="demo-history-log">{state.logs.filter(l=>l.resource==='announcement'&&l.resourceID===historyID).map(l=><details key={l.logID}><summary>{l.action} · {formatDate(l.createdAt,runtime,{dateStyle:'medium',timeStyle:'medium'})}</summary><pre>{JSON.stringify(JSON.parse(l.afterJSON),null,2)}</pre></details>)}{!state.logs.some(l=>l.resource==='announcement'&&l.resourceID===historyID)&&<p>{translateUi("该记录尚无修改历史。")}</p>}</div>}
    </section>
  </article>
}
