import { useState } from 'react'
import TeachingWeeks from './TeachingWeeks.jsx'
import { translateUi, uiLocale } from "../localization.js"
import { useSchoolDemo } from '../demo/DemoContext.jsx'
import { noticeStatus, scopeLabel } from '../demo/schoolDemo.js'
import { parseIcs } from '../data/utils/parseIcs.js'
import CampusIcon from './CampusIcon.jsx'
import CalendarPreview from './CalendarPreview.jsx'
import DashboardMapPreview from './DashboardMapPreview.jsx'
import { dateKey, formatCurrency, formatDate } from '../config/runtime.js'

const statusLabels = {
    pending: translateUi("待审批"),
    approved: translateUi("已批准"),
    rejected: translateUi("已驳回"),
    withdrawn: translateUi("已撤下"),
}

function DashboardPanel({ advertisements, adStats, onOpenConsole, active }) {
    const { state, isDemo, runtime } = useSchoolDemo()
    const todayKey = dateKey(new Date(), runtime)
    const currentTerm = state.semesters.filter(t => t.startDate <= todayKey).sort((a,b)=>b.startDate.localeCompare(a.startDate))[0]
    const table = isDemo ? state.timetables.find(t => t.semesterID === currentTerm?.semesterID) : state.dashboard.timetable
    const dayText = value => formatDate(value, runtime, { dateStyle: 'medium' })
    const timeText = value => formatDate(value, runtime, { timeStyle: 'short' })
    const timetableCourses = isDemo
        ? parseIcs(state.fileContents[`timetable:${table?.baseVersionID}`]).slice(0, 5)
        : (state.dashboard.timetable?.events || []).map(event => ({
            id: event.uid, title: event.title, date: dayText(event.startTime),
            timeText: `${timeText(event.startTime)}–${timeText(event.endTime)}`,
            teacher: event.location || '—',
        }))
    const calendarEvents = isDemo
        ? parseIcs(state.fileContents[`calendar:${currentTerm?.calendarVersionID}`]).slice(0, 5)
            .map(event => ({ id: event.id, key: event.startValue.slice(0, 8).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), title: event.title, time: `${event.date} · ${event.timeText}` }))
        : state.dashboard.calendarEvents.map(event => ({
            id: event.uid, key: dateKey(event.startTime, runtime), title: event.title,
            time: `${dayText(event.startTime)} · ${timeText(event.startTime)}–${timeText(event.endTime)}`,
        }))
    const currentFile = state.timetableVersions.find(v=>v.versionID===table?.baseVersionID)
    const adDailyMetrics = adStats.dailyMetrics
    const nextDashboardPlans = isDemo ? [translateUi("通知、审批与教学安排可演示"), translateUi("修改保留在本次登录中"), translateUi("刷新或退出后恢复示例数据")] : [translateUi("学校资料与教学安排来自服务器"), translateUi("审批与通知操作保存到服务器"), translateUi("付款、曝光和在线统计尚未接入")]
    const currentOnlineStudents = adStats.currentOnlineStudents
    const notices = isDemo ? state.announcements.slice(0, 5) : state.dashboard.notices
    const recentNotices = notices.map(notice => {
        const start = notice.startTime
        const anotherYear = start && dateKey(start, runtime).slice(0, 4) !== todayKey.slice(0, 4)
        return {
            id: notice.announceID,
            title: notice.title,
            type: notice.type,
            date: start ? formatDate(start, runtime, { month: 'short', day: 'numeric', year: anotherYear ? 'numeric' : undefined }) : '—',
            time: noticeStatus(notice) === 'revoked' ? translateUi("已撤回") : start ? timeText(start) : '—',
        }
    })
    const pendingAdvertisements = advertisements.filter((item) => item.status === 'pending')
    const maxTrendValue = Math.max(
        ...adDailyMetrics.map((item) => item.approved + item.rejected),
        1,
    )
    const maxRejectionCount = Math.max(...adStats.rejectionReasons.map((item) => item.count), 1)

    function getNoticeTypeClass(type) {
        if (type === 1) return 'notice-type-badge urgent'
        if (type === 2) return 'notice-type-badge important'
        if (type === 0) return 'notice-type-badge daily'
        return 'notice-type-badge normal'
    }

    const activeTerm = currentTerm?.endDate >= todayKey ? currentTerm : null
    const [selection, setSelection] = useState(null)
    const termKey = [activeTerm?.semesterID, activeTerm?.firstMonday, activeTerm?.endDate].join('/')
    const calendarSelection = selection?.termKey === termKey ? selection : null
    function selectDate(value) {
        setSelection(value ? { ...value, termKey } : null)
    }

    return (
        <>
            <section className="campus-cover">
                <div>
                    <h1>{translateUi("工作概览")}</h1>
                    <time className="cover-date" dateTime={todayKey}>
                        {formatDate(new Date(), runtime, { year: 'numeric', month: 'long', day: 'numeric' })}
                        <span>{formatDate(new Date(), runtime, { weekday: 'long' })}</span>
                    </time>
                </div>
                <div className="cover-actions">
                    <button type="button" className="cover-review" onClick={() => onOpenConsole('ads', 'pending')}>
                        {translateUi("广告审批")}<b>{adStats.pendingCount}</b>
                    </button>
                    <button type="button" className="primary-action" onClick={() => onOpenConsole('notice')}>
                        <CampusIcon name="plus" size={17} />{translateUi("新增通知")}
                    </button>
                </div>
            </section>

            <TeachingWeeks term={activeTerm} today={todayKey} selection={calendarSelection} onSelect={selectDate} />

            <div className="overview-grid">
                <div className="overview-stack">
                    <article className="info-card notice-preview">
                        <div className="overview-heading">
                            <h2>{translateUi("最近通知")}</h2>
                            <button type="button" className="text-link" aria-label={translateUi("查看全部通知")} onClick={() => onOpenConsole('notice', 'records')}>
                                {translateUi("查看全部")}<CampusIcon name="arrow" size={15} />
                            </button>
                        </div>
                        <ul className="notice-feed">
                            {recentNotices.map(notice => (
                                <li key={notice.id}>
                                    <span className={getNoticeTypeClass(notice.type)}>{[translateUi("日常"), translateUi("紧急"), translateUi("重要")][notice.type]}</span>
                                    <strong>{notice.title}</strong>
                                    <small>{notice.date}<span>{notice.time}</span></small>
                                </li>
                            ))}
                        </ul>
                        {!recentNotices.length && <p className="overview-empty">{translateUi("暂无通知")}</p>}
                    </article>
                    <article className="info-card pending-ad-card">
                        <div className="overview-heading">
                            <h2>{translateUi("待审批广告")}<span className="count-label">{adStats.pendingCount}</span></h2>
                            <button type="button" className="text-link" aria-label={translateUi("查看全部待审批广告")} onClick={() => onOpenConsole('ads', 'pending')}>
                                {translateUi("查看全部")}<CampusIcon name="arrow" size={15} />
                            </button>
                        </div>
                        <div className="pending-ad-list">
                            {pendingAdvertisements.slice(0, 3).map(item => (
                                <button type="button" key={item.adID} onClick={() => onOpenConsole('ads', 'pending', item.adID)}
                                    aria-label={translateUi("查看{1}的广告申请", item.mainShop?.shopName)}>
                                    <span className="shop-category-tile" aria-hidden="true">{item.mainShop?.shopName?.slice(0,1)}</span>
                                    <span>
                                        <strong>{item.mainShop?.shopName}</strong>
                                        <small>{item.saleEvent?.saleRule} · {formatShortDate(item.startTime, runtime)}–{formatShortDate(item.endTime, runtime)}</small>
                                    </span>
                                    <span>
                                        {formatCurrency(item.order?.price, runtime, uiLocale, item.currency)}
                                        <small>{translateUi("已等待 {1}", formatRelativeWaiting(item.review?.submittedAt))}</small>
                                    </span>
                                    <CampusIcon name="right" size={15} />
                                </button>
                            ))}
                            {!pendingAdvertisements.length && <p className="overview-empty">{translateUi("所有申请已处理")}</p>}
                        </div>
                    </article>
                </div>
                <div className="overview-stack">
                    <CalendarPreview today={todayKey} events={calendarEvents} onOpen={() => onOpenConsole('calendar')}
                        selection={calendarSelection} onSelect={selectDate} />
                </div>
            </div>

            <article className="info-card course-preview">
                <div className="overview-heading">
                    <h2>{table ? translateUi("{1} 班课表", table.classID) : translateUi("课表预览")}</h2>
                    <button type="button" className="text-link" aria-label={translateUi("打开课表管理")} onClick={() => onOpenConsole('timetable')}>
                        {translateUi("管理")}<CampusIcon name="arrow" size={15} />
                    </button>
                </div>
                {table && <p className="course-scope">{scopeLabel(table, state.directory)}</p>}
                {timetableCourses.length ? (
                    <table className="course-table">
                        <thead><tr>
                            <th>{translateUi("课程")}</th><th>{translateUi("日期")}</th>
                            <th>{translateUi("时间")}</th><th>{isDemo ? translateUi("教师") : translateUi("地点")}</th>
                        </tr></thead>
                        <tbody>{timetableCourses.map(course => (
                            <tr key={course.id}>
                                <td>{course.title}</td>
                                <td>{[course.date, course.weekday].filter(Boolean).join(" · ")}</td>
                                <td>{course.timeText}</td>
                                <td>{course.teacher}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                ) : <p className="overview-empty">{table ? translateUi("暂无课程") : translateUi("上传常规课表后显示预览")}</p>}
                {table && <small className="course-source">{isDemo ? (currentFile ? translateUi("{1} · 文件内容预览", currentFile.originalName) : translateUi("ICS 文件")) : translateUi("当前生效课表 · 后续课程")}</small>}
            </article>

            <DashboardMapPreview active={active} onOpenConsole={onOpenConsole} />

            <section className="dashboard-section-heading">
                <div>
                    <h2>{translateUi("广告运营概览")}</h2>
                    <p>{isDemo?translateUi("演示数据 · 审批结果仅在本次会话中保存"):translateUi("服务器数据 · 审批结果同步保存")}</p>
                </div>
                <button type="button" className="section-link-button" onClick={() => onOpenConsole('ads', 'all')}>
                    {translateUi("查看全部")}
                    <span aria-hidden="true">→</span>
                </button>
            </section>

            <section className="ad-kpi-grid" aria-label={translateUi("广告审批关键指标")}>
                <KpiCard label={translateUi("待审数量")} value={adStats.pendingCount} unit={translateUi("条")} note={translateUi("需要学校管理员处理")} />
                <KpiCard label={translateUi("平均等待时间")} value={adStats.averageWaitingHours} unit={translateUi("小时")} note={translateUi("从首次提交起计算")} />
                <KpiCard label={translateUi("审批通过率")} value={adStats.approvalRate} unit="%" note={translateUi("不包含仍待审广告")} />
                <KpiCard label={translateUi("本周处理量")} value={adStats.processedThisWeek} unit={translateUi("条")} note={translateUi("最近七天的审批操作次数")} />
            </section>

            <section className="ad-analytics-grid">
                <article className="info-card ad-trend-card">
                    <div className="card-title-row">
                        <div>
                            <h3>{translateUi("七日审批趋势")}</h3>
                        </div>
                        <div className="trend-legend" aria-label={translateUi("图例")}>
                            <span className="submitted">{translateUi("批准")}</span>
                            <span className="processed">{translateUi("驳回")}</span>
                            <span className="pending">{translateUi("合计")}</span>
                        </div>
                    </div>

                    <div className="trend-chart" role="img" aria-label={translateUi("最近七天广告批准与驳回操作趋势")}>
                        {adDailyMetrics.map((metric) => {
                            const processed = metric.approved + metric.rejected

                            return (
                                <div className="trend-day" key={metric.date}>
                                    <div className="trend-bars">
                                        <span className="submitted" style={{ height: `${(metric.approved / maxTrendValue) * 100}%` }} title={translateUi("批准 {1}", metric.approved)} />
                                        <span className="processed" style={{ height: `${(metric.rejected / maxTrendValue) * 100}%` }} title={translateUi("驳回 {1}", metric.rejected)} />
                                        <span className="pending" style={{ height: `${(processed / maxTrendValue) * 100}%` }} title={translateUi("合计 {1}", processed)} />
                                    </div>
                                    <small>{metric.date.slice(5).replace('-', '/')}</small>
                                </div>
                            )
                        })}
                    </div>
                </article>

                <article className="info-card rejection-card">
                    <h3>{translateUi("驳回原因分布")}</h3>
                    <div className="rejection-reason-list">
                        {!adStats.rejectionReasons.length && <p className="overview-empty">{translateUi("暂无驳回记录")}</p>}
                        {adStats.rejectionReasons.map((item) => (
                            <div key={item.reason}>
                                <div>
                                    <span>{item.reason}</span>
                                    <strong>{item.count}</strong>
                                </div>
                                <span className="reason-track">
                                    <span style={{ width: `${(item.count / maxRejectionCount) * 100}%` }} />
                                </span>
                            </div>
                        ))}
                    </div>
                </article>
            </section>

            <section className="ad-commercial-grid">
                <article className="info-card revenue-card ad-revenue-card">
                    <p className="eyebrow">{translateUi("广告报价总额")}</p>
                    <h2>{adStats.quoteTotals.length
                        ? adStats.quoteTotals.map(total => formatCurrency(total.amount, { ...runtime, currency: total.currency }, uiLocale)).join(' + ')
                        : formatCurrency(null, runtime, uiLocale)}</h2>
                    <p>{translateUi(isDemo ? "共 {1} 笔演示报价，尚未接入付款与到账数据。" : "共 {1} 笔报价，尚未接入付款与到账数据。", advertisements.length)}</p>
                </article>

                <article className="info-card commercial-stat-card">
                    <p className="eyebrow">{translateUi("当前投放")}</p>
                    <h3>{adStats.activeAdsCount}{" " + translateUi("个广告位生效")}</h3>
                    <div>
                        <span>{translateUi("L 横幅") + " "}<strong>{adStats.activeLargeAds}</strong></span>
                        <span>{translateUi("S 方形") + " "}<strong>{adStats.activeSmallAds}</strong></span>
                    </div>
                </article>

                <article className="info-card commercial-stat-card">
                    <p className="eyebrow">{translateUi("投放数据")}</p>
                    <h3>{translateUi("尚未接入")}</h3>
                    <div><span>{translateUi("曝光") + " "}<strong>—</strong></span><span>{translateUi("点击") + " "}<strong>—</strong></span><span>{translateUi("到账") + " "}<strong>—</strong></span></div>
                </article>
            </section>

            <section className="info-card table-card advertisement-order-table">
                <div className="section-title">
                    <div>
                        <h3>{translateUi("商户投放与报价")}</h3>
                    </div>
                    <span className="table-record-count">{translateUi(isDemo ? "共 {1} 条演示记录" : "共 {1} 条记录", advertisements.length)}</span>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>{translateUi("商户")}</th>
                            <th>{translateUi("报价方案")}</th>
                            <th>{translateUi("报价单")}</th>
                            <th>{translateUi("报价")}</th>
                            <th>{translateUi("投放周期")}</th>
                            <th>{translateUi("广告位")}</th>
                            <th>{translateUi("审批状态")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {advertisements.map((advertisement) => (
                            <tr key={advertisement.adID}>
                                <td>{advertisement.mainShop?.shopName}</td>
                                <td className="table-long-copy" title={advertisement.saleEvent?.saleRule}>{advertisement.saleEvent?.saleRule}</td>
                                <td>{advertisement.order?.orderID}</td>
                                <td>{formatCurrency(advertisement.order?.price, runtime, uiLocale, advertisement.currency)}</td>
                                <td>{formatTableDate(advertisement.startTime, runtime)} — {formatTableDate(advertisement.endTime, runtime)}</td>
                                <td>{advertisement.type === 'L' ? translateUi("L · 横幅") : translateUi("S · 方形")}</td>
                                <td>
                                    <span className={`review-status ${advertisement.status}`}>
                                        {statusLabels[advertisement.status]}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </section>
            <footer className="overview-footer">
                <details><summary>{isDemo ? translateUi("本地演示") : translateUi("已连接服务器")}</summary>
                    <ul>{nextDashboardPlans.map(plan => <li key={plan}>{plan}</li>)}</ul>
                </details>
                <span>{translateUi("当前在线人数")} · {currentOnlineStudents == null ? translateUi("实时在线统计尚未接入") : currentOnlineStudents.toLocaleString(uiLocale)}</span>
            </footer>
        </>
    )
}

function KpiCard({ label, value, unit, note }) {
    return (
        <article className="info-card ad-kpi-card">
            <span>{label}</span>
            <strong>{value ?? '—'}<small>{unit}</small></strong>
            <p>{note}</p>
        </article>
    )
}

function formatTableDate(value, runtime) {
    return value ? formatDate(value, runtime, { year:'numeric', month:'2-digit', day:'2-digit' }, uiLocale) : translateUi("长期")
}

function formatShortDate(value, runtime) {
    return value ? formatDate(value, runtime, { month:'numeric', day:'numeric' }, uiLocale) : translateUi("长期")
}

function formatRelativeWaiting(value) {
    if (!value) return translateUi("刚刚")

    const hours = Math.max(
        0,
        Math.round((Date.now() - new Date(value).getTime()) / 3_600_000),
    )

    return hours < 24 ? translateUi("{1} 小时", hours) : translateUi("{1} 天", Math.floor(hours / 24))
}

export default DashboardPanel
