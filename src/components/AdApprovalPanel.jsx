import { translateUi, uiLocale } from "../localization.js"
import { useMemo, useState } from 'react'
import { useSchoolDemo } from '../demo/DemoContext.jsx'
import CampusIcon from './CampusIcon.jsx'
import HoverQuickControl from './HoverQuickControl.jsx'
import { formatCurrency, formatDate } from '../config/runtime.js'

const options=[['all',translateUi("全部")],['pending',translateUi("待审批")],['approved',translateUi("已批准")],['rejected',translateUi("已驳回")],['withdrawn',translateUi("已撤下")]]
const labels=Object.fromEntries(options)
const priority={pending:0,rejected:1,approved:2,withdrawn:3}
const actionLabels={approve:translateUi("批准投放"),reject:translateUi("驳回"),edit_reason:translateUi("修改驳回原因"),undo_rejection:translateUi("撤销驳回"),withdraw:translateUi("撤下广告"),resubmit:translateUi("重新送审")}
const allowedActions={pending:['reject','approve'],approved:['withdraw'],rejected:['edit_reason','undo_rejection'],withdrawn:['resubmit']}
export default function AdApprovalPanel({advertisements,initialAdID=null,onReviewDecision,statusFilter,onStatusFilterChange,showToast}) {
  const {state,isDemo,history:loadHistory,runtime}=useSchoolDemo()
  const date=value=>value?formatDate(value,runtime,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'},uiLocale):translateUi("长期")
  const day=value=>value?formatDate(value,runtime,{month:'numeric',day:'numeric'},uiLocale):translateUi("长期")
  const [historyBusy,setHistoryBusy]=useState(false)
  const [query,setQuery]=useState(''),[sortBy,setSortBy]=useState('status'),[direction,setDirection]=useState('primary')
  const [selectedID,setSelectedID]=useState(initialAdID),[editor,setEditor]=useState(null),[reason,setReason]=useState('')
  const counts=Object.fromEntries(options.map(([id])=>[id,id==='all'?advertisements.length:advertisements.filter(a=>a.status===id).length]))
  const rows=useMemo(()=>advertisements.filter(a=>(statusFilter==='all'||a.status===statusFilter)&&[a.shopName,a.orderNumber,a.adID,a.packageName].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>{
    const cmp=sortBy==='shopName'?a.shopName.localeCompare(b.shopName,uiLocale):sortBy==='submittedAt'?Date.parse(b.submittedAt)-Date.parse(a.submittedAt):sortBy==='adSize'?a.type.localeCompare(b.type):priority[a.status]-priority[b.status]
    return (direction==='primary'?1:-1)*(cmp||a.adID-b.adID)
  }),[advertisements,statusFilter,query,sortBy,direction])
  const selected=rows.find(a=>a.adID===selectedID)||rows[0]
  function select(id){setSelectedID(id);setEditor(null);setReason('')}
  function changeFilter(id){onStatusFilterChange(id);select(null)}
  async function commit(action) {
    if(!selected)return
    try {
      await onReviewDecision(selected.adID,action,reason.trim())
      showToast(translateUi("已{1} · AD-{2}", {approve:translateUi("批准投放"),reject:translateUi("驳回"),withdraw:translateUi("撤下"),resubmit:translateUi("重新送审"),edit_reason:translateUi("更新原因"),undo_rejection:translateUi("撤销驳回")}[action], selected.adID))
      if(action!=='edit_reason')setSelectedID(rows.find(a=>a.adID!==selected.adID)?.adID||null)
      setEditor(null);setReason('')
    }catch(error){showToast(error.message,'warning')}
  }
  function act(action) {
    if(['reject','withdraw','edit_reason'].includes(action)){setEditor(action);setReason(action==='edit_reason'?selected.reason:'')}
    else commit(action)
  }
  const history=state.logs.filter(l=>l.resource==='advertisement'&&l.resourceID===selected?.adID)
  return <section className="approval-module" aria-labelledby="ad-approval-heading">
    <header className="module-heading-row"><h2 id="ad-approval-heading">{translateUi("广告审批")}</h2><div className="approval-summary-pill"><strong>{counts.pending}</strong><span>{translateUi("条待处理")}</span></div></header>
    <div className="approval-toolbar">
      <div className="approval-filter-group" role="group" aria-label={translateUi("审批状态筛选")}>
        {options.map(([id,label])=><div className={`filter-option-cell ${statusFilter===id?'active':''}`} key={id}>
          <button type="button" aria-pressed={statusFilter===id} className={statusFilter===id?'active':''} onClick={()=>changeFilter(id)}>{label}<span className={`filter-count ${id}`}>{counts[id]}</span></button>
          {id===statusFilter&&selected&&id!=='all'&&<HoverQuickControl kind="status" label={translateUi("{1}快捷操作", label)}>{allowedActions[id].map(action=><button key={action} type="button" data-close-quick onClick={()=>act(action)}>{actionLabels[action]}</button>)}</HoverQuickControl>}
        </div>)}
      </div>
      <label className="approval-search"><span className="approval-search-prefix" aria-hidden="true"><CampusIcon name="search" size={17} /></span><input type="search" aria-label={translateUi("搜索广告")} value={query} onChange={e=>{setQuery(e.target.value);select(null)}} placeholder={translateUi("搜索商户、广告或报价单号")} /></label>
    </div>
    <div className="approval-workspace">
      <section className="approval-list-panel" aria-label={translateUi("广告审批列表")}>
        <div className="approval-list-caption"><strong>{rows.length}{" " + translateUi("条申请")}</strong><div className="approval-sort-controls">
          <select aria-label={translateUi("排序依据")} value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="status">{translateUi("审批状态")}</option><option value="shopName">{translateUi("商户名称")}</option><option value="submittedAt">{translateUi("提交时间")}</option><option value="adSize">{translateUi("广告尺寸")}</option></select>
          <select aria-label={translateUi("排序方向")} value={direction} onChange={e=>setDirection(e.target.value)}><option value="primary">{translateUi("正序")}</option><option value="secondary">{translateUi("倒序")}</option></select>
        </div></div>
        <div className="approval-list-scroll">{rows.map(a=><button key={a.adID} type="button" className={`approval-list-item ${selected?.adID===a.adID?'selected':''}`} onClick={()=>select(a.adID)}>
          <span className="shop-category-tile" aria-hidden="true">{a.shopName.slice(0,1)}</span><span className="approval-list-copy"><strong>{a.shopName}</strong><span>{a.type==='L'?translateUi("首页横幅"):translateUi("方形卡片")} · {day(a.startTime)}</span><small>AD-{a.adID} · {date(a.submittedAt)}</small></span><span className={`review-status ${a.status}`}>{labels[a.status]}</span>
        </button>)}{!rows.length&&<div className="approval-empty-state"><strong>{translateUi("没有符合条件的广告")}</strong><p>{translateUi("试试切换状态或清空搜索。")}</p></div>}</div>
      </section>
      <section className="approval-detail-panel" aria-live="polite">
        {selected?<>
          <div className="review-detail-heading"><div><p className="eyebrow">AD-{selected.adID}</p><h3>{selected.shopName}</h3></div><span className={`review-status ${selected.status}`}>{labels[selected.status]}</span></div>
          <figure className={`ad-creative-preview ${selected.type==='L'?'large':'small'}`} aria-label={translateUi("广告素材")}>{isDemo?<div className="creative-copy"><strong>{selected.packageName}</strong><small>{translateUi("DEMO · 素材占位")}</small></div>:<a href={selected.img} target="_blank" rel="noreferrer" aria-label={translateUi("打开原始广告素材")}><img src={selected.img} alt={translateUi("{1}的广告素材", selected.shopName)} /></a>}</figure>
          <dl className="review-facts">
            <div><dt>{translateUi("投放位置")}</dt><dd>{selected.type==='L'?translateUi("首页横幅 · 3:1"):translateUi("方形卡片 · 1:1")}</dd></div>
            <div><dt>{translateUi("投放周期")}</dt><dd>{date(selected.startTime)} — {date(selected.endTime)}</dd></div>
            <div><dt>{translateUi("报价")}</dt><dd className="detail-price">{formatCurrency(selected.amount,runtime,uiLocale,selected.currency)}<small>{translateUi("付款尚未接入")}</small></dd></div>
          </dl>
          {selected.reason&&<div className={`review-history ${selected.status}`}><span>{selected.status==='withdrawn'?translateUi("撤下原因"):translateUi("驳回原因")}</span><strong>{selected.reason}</strong></div>}
          <details className="review-secondary-details"><summary>{translateUi("申请信息与操作记录")}</summary>{!isDemo&&<button type="button" className="quiet-action" disabled={historyBusy} onClick={async()=>{setHistoryBusy(true);try{await loadHistory('advertisements',selected.adID)}catch(e){showToast(e.message,'warning')}finally{setHistoryBusy(false)}}}>{historyBusy?translateUi("正在读取…"):translateUi("读取操作记录")}</button>}<dl><div><dt>{translateUi("报价单")}</dt><dd>{selected.orderNumber||translateUi("未关联")}</dd></div><div><dt>{translateUi("首次提交")}</dt><dd>{date(selected.submittedAt)}</dd></div><div><dt>{translateUi("促销引用")}</dt><dd>SALE-{selected.saleID}</dd></div><div><dt>{translateUi("素材地址")}</dt><dd className="creative-source">{selected.img}</dd></div></dl><div className="review-audit-list">{history.map(l=><p key={l.logID}><span>{actionLabels[l.action]||l.action}</span><time>{date(l.createdAt)}</time></p>)}{!history.length&&<p>{isDemo?translateUi("尚无演示操作记录"):translateUi("点击读取操作记录")}</p>}</div></details>
          <div className="review-decision-bar">
            {editor?<div className="review-reason-form"><label>{editor==='withdraw'?translateUi("撤下原因（必填）"):editor==='edit_reason'?translateUi("驳回原因"):translateUi("驳回原因（选填）")}<textarea aria-label={translateUi("审核原因")} rows={2} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)} placeholder={translateUi("填写可供商户改进或核对的原因")} /></label><div className="approval-actions"><button className="quiet-action" onClick={()=>setEditor(null)}>{translateUi("取消")}</button><button className="confirm-reject-action" disabled={editor==='withdraw'&&!reason.trim()} onClick={()=>commit(editor)}>{editor==='edit_reason'?translateUi("保存原因"):actionLabels[editor]}</button></div></div>:<><span className="review-decision-hint">{selected.status==='pending'?translateUi("核对素材与时间后处理"):selected.status==='withdrawn'?translateUi("重新送审后需再次审批"):translateUi("操作将保留在审核记录中")}</span><div className="approval-actions">{allowedActions[selected.status].map(action=><button key={action} type="button" className={['approve','resubmit'].includes(action)?'primary-approve-action':'quiet-action'} onClick={()=>act(action)}>{actionLabels[action]}</button>)}</div></>}
          </div>
        </>:<div className="approval-detail-empty"><strong>{translateUi("暂无可审核内容")}</strong><p>{translateUi("选择一条申请查看素材和投放信息。")}</p></div>}
      </section>
    </div>
  </section>
}
