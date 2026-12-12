import { translateUi } from '../../localization.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSchoolDemo } from '../../demo/DemoContext.jsx'
import { formatDate } from '../../config/runtime.js'
import { scopeKey, scopeLabel } from './scope.js'
import {
  STUDENT_CSV_HEADERS,
  STUDENT_LIMITS,
  accountState,
  addressLines,
  importErrorText,
  validateStudentCsv,
  readUtf8File,
  validateAccountInput,
  validateCsvFile,
  validateDirectoryAction,
  validateStudentInput,
} from './validation.js'

const tabs = [
  ['organization', translateUi('组织架构')],
  ['students', translateUi('学生')],
  ['accounts', translateUi('账号列表')],
  ['status', translateUi('服务器状态')],
]

const emptyDirectory = { campuses: [], compounds: [], departments: [], classes: [] }
const pageSize = 20

function useRequest() {
  const pending = useRef(false)
  return useCallback(async (operation) => {
    if (pending.current) throw new Error(translateUi('上一个请求正在处理中。'))
    pending.current = true
    try {
      return await operation()
    } finally {
      pending.current = false
    }
  }, [])
}

function useInitialRequest(load) {
  const [ready, setReady] = useState(false)
  const latestLoad = useRef(load)
  useEffect(() => {
    latestLoad.current = load
  }, [load])
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    Promise.resolve()
      .then(() => latestLoad.current(controller.signal))
      .catch(() => {})
      .finally(() => { if (active) setReady(true) })
    return () => {
      active = false
      controller.abort()
    }
  }, [])
  return ready
}

export default function SchoolSetupPanel({ initialTab = 'organization' }) {
  const [activeTab, setActiveTab] = useState(tabs.some(([id]) => id === initialTab) ? initialTab : 'organization')
  const [directory, setDirectory] = useState(emptyDirectory)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const { getDirectory } = useSchoolDemo()

  const loadDirectory = useCallback(async (signal) => {
    if (!signal) setLoading(true)
    setError('')
    try {
      const next = await getDirectory(signal)
      setDirectory({ ...emptyDirectory, ...next })
    } catch (requestError) {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [getDirectory])

  const initialReady = useInitialRequest(loadDirectory)
  const refresh = useCallback(() => loadDirectory(), [loadDirectory])
  const notify = useCallback((message) => {
    setError('')
    setSuccess(message)
  }, [])

  return (
    <section className="school-setup" aria-labelledby="school-setup-heading">
      <header className="module-heading-row school-setup-heading">
        <div>
          <h2 id="school-setup-heading">{translateUi('学校设置')}</h2>
        </div>
        <button type="button" className="quiet-action" onClick={refresh} disabled={loading}>
          {translateUi('刷新')}
        </button>
      </header>

      <div className="school-setup-tabs" role="tablist" aria-label={translateUi('学校设置分区')}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`school-setup-tab-${id}`}
            aria-controls={`school-setup-panel-${id}`}
            aria-selected={activeTab === id}
            className={activeTab === id ? 'active' : ''}
            onClick={() => {
              setActiveTab(id)
              setError('')
              setSuccess('')
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="school-setup-feedback error" role="alert">{error}</p>}
      {success && <p className="school-setup-feedback success" role="status">{success}</p>}

      <div
        className="school-setup-panel"
        role="tabpanel"
        id={`school-setup-panel-${activeTab}`}
        aria-labelledby={`school-setup-tab-${activeTab}`}
      >
        {loading || !initialReady ? (
          <div className="school-setup-loading" role="status" aria-label={translateUi('正在读取学校设置')}>
            <span />
            <span />
            <span />
          </div>
        ) : (
          <>
            {activeTab === 'organization' && (
              <OrganizationSection
                directory={directory}
                onChanged={async (message) => {
                  await refresh()
                  notify(message)
                }}
                onError={setError}
              />
            )}
            {activeTab === 'students' && (
              <StudentsSection
                directory={directory}
                onChanged={notify}
                onError={setError}
              />
            )}
            {activeTab === 'accounts' && (
              <AccountsSection
                directory={directory}
                onChanged={notify}
                onError={setError}
              />
            )}
            {activeTab === 'status' && <StatusSection />}
          </>
        )}
      </div>
    </section>
  )
}

function OrganizationSection({ directory, onChanged, onError }) {
  const { updateDirectory } = useSchoolDemo()
  const run = useRequest()
  const [campus, setCampus] = useState({ areaID: '', areaName: '', areaAddress: '' })
  const [compound, setCompound] = useState({ compoundID: '', compoundName: '' })
  const [department, setDepartment] = useState({ departmentID: '', compoundID: '', departmentName: '' })
  const [newClass, setNewClass] = useState({ compoundID: '', departmentID: '', classID: '' })
  const [pending, setPending] = useState(false)

  async function submit(action, input, message, reset) {
    const errors = validateDirectoryAction(action, input, directory)
    if (errors.length) {
      onError(errors[0])
      return
    }
    setPending(true)
    try {
      await run(() => updateDirectory(action, input))
      reset()
      await onChanged(message)
    } catch (requestError) {
      onError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  const departmentsForCompound = directory.departments.filter(
    (item) => !newClass.compoundID || item.compoundID === Number(newClass.compoundID),
  )

  return (
    <div className="school-setup-grid">
      <section className="school-setup-card">
        <h3>{translateUi('校区')}</h3>
        <RecordList
          empty={translateUi('暂无校区。')}
          rows={directory.campuses.map((item) => ({
            key: item.areaID,
            title: item.areaName,
            detail: item.areaAddress?.join(' · ') || translateUi('未填写地址'),
            action: translateUi('编辑'),
            onAction: () => setCampus({
              areaID: String(item.areaID),
              areaName: item.areaName,
              areaAddress: (item.areaAddress || []).join('\n'),
            }),
          }))}
        />
        <form className="school-setup-form" onSubmit={(event) => {
          event.preventDefault()
          submit(
            campus.areaID ? 'update_campus' : 'create_campus',
            {
              ...(campus.areaID ? { areaID: Number(campus.areaID) } : {}),
              areaName: campus.areaName,
              areaAddress: addressLines(campus.areaAddress),
            },
            campus.areaID ? translateUi('校区已更新。') : translateUi('校区已添加。'),
            () => setCampus({ areaID: '', areaName: '', areaAddress: '' }),
          )
        }}>
          <label className="full-row">
            {translateUi('校区名称')}
            <input
              value={campus.areaName}
              maxLength={100}
              onChange={(event) => setCampus({ ...campus, areaName: event.target.value })}
            />
          </label>
          <label className="full-row">
            {translateUi('地址（每行一段）')}
            <textarea
              value={campus.areaAddress}
              rows={3}
              onChange={(event) => setCampus({ ...campus, areaAddress: event.target.value })}
            />
          </label>
          <div className="school-setup-actions full-row">
            {campus.areaID && (
              <button type="button" className="quiet-action" onClick={() => setCampus({ areaID: '', areaName: '', areaAddress: '' })}>
                {translateUi('取消编辑')}
              </button>
            )}
            <button type="submit" className="primary-action" disabled={pending}>
              {campus.areaID ? translateUi('保存校区') : translateUi('添加校区')}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>{translateUi('学院')}</h3>
        <RecordList
          empty={translateUi('暂无学院。')}
          rows={directory.compounds.map((item) => ({
            key: item.compoundID,
            title: item.compoundName,
            action: translateUi('编辑'),
            onAction: () => setCompound({ compoundID: String(item.compoundID), compoundName: item.compoundName }),
          }))}
        />
        <form className="school-setup-form" onSubmit={(event) => {
          event.preventDefault()
          submit(
            compound.compoundID ? 'update_compound' : 'create_compound',
            {
              ...(compound.compoundID ? { compoundID: Number(compound.compoundID) } : {}),
              compoundName: compound.compoundName,
            },
            compound.compoundID ? translateUi('学院已更新。') : translateUi('学院已添加。'),
            () => setCompound({ compoundID: '', compoundName: '' }),
          )
        }}>
          <label className="full-row">
            {translateUi('学院名称')}
            <input
              value={compound.compoundName}
              maxLength={100}
              onChange={(event) => setCompound({ ...compound, compoundName: event.target.value })}
            />
          </label>
          <div className="school-setup-actions full-row">
            <button type="submit" className="primary-action" disabled={pending}>
              {compound.compoundID ? translateUi('保存学院') : translateUi('添加学院')}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>{translateUi('院系')}</h3>
        <RecordList
          empty={translateUi('暂无院系。')}
          rows={directory.departments.map((item) => ({
            key: item.departmentID,
            title: item.departmentName,
            detail: directory.compounds.find((compoundItem) => compoundItem.compoundID === item.compoundID)?.compoundName,
            action: translateUi('编辑'),
            onAction: () => setDepartment({
              departmentID: String(item.departmentID),
              compoundID: String(item.compoundID),
              departmentName: item.departmentName,
            }),
          }))}
        />
        <form className="school-setup-form" onSubmit={(event) => {
          event.preventDefault()
          submit(
            department.departmentID ? 'update_department' : 'create_department',
            {
              ...(department.departmentID ? { departmentID: Number(department.departmentID) } : {}),
              compoundID: Number(department.compoundID),
              departmentName: department.departmentName,
            },
            department.departmentID ? translateUi('院系已更新。') : translateUi('院系已添加。'),
            () => setDepartment({ departmentID: '', compoundID: '', departmentName: '' }),
          )
        }}>
          <label>
            {translateUi('学院')}
            <select
              value={department.compoundID}
              disabled={Boolean(department.departmentID)}
              onChange={(event) => setDepartment({ ...department, compoundID: event.target.value })}
            >
              <option value="">{translateUi('选择学院')}</option>
              {directory.compounds.map((item) => (
                <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>
              ))}
            </select>
          </label>
          <label>
            {translateUi('院系名称')}
            <input
              value={department.departmentName}
              maxLength={100}
              onChange={(event) => setDepartment({ ...department, departmentName: event.target.value })}
            />
          </label>
          <div className="school-setup-actions full-row">
            <button type="submit" className="primary-action" disabled={pending}>
              {department.departmentID ? translateUi('保存院系') : translateUi('添加院系')}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>{translateUi('班级')}</h3>
        <RecordList
          empty={translateUi('暂无班级。')}
          rows={directory.classes.map((item) => ({
            key: scopeKey(item),
            title: translateUi('{1} 班', item.classID),
            detail: scopeLabel(item, directory),
            action: translateUi('删除'),
            onAction: () => submit(
              'delete_class',
              item,
              translateUi('班级已删除。'),
              () => {},
            ),
          }))}
        />
        <form className="school-setup-form" onSubmit={(event) => {
          event.preventDefault()
          submit(
            'create_class',
            {
              compoundID: Number(newClass.compoundID),
              departmentID: Number(newClass.departmentID),
              classID: Number(newClass.classID),
            },
            translateUi('班级已添加。'),
            () => setNewClass({ compoundID: '', departmentID: '', classID: '' }),
          )
        }}>
          <label>
            {translateUi('学院')}
            <select
              value={newClass.compoundID}
              onChange={(event) => setNewClass({ ...newClass, compoundID: event.target.value, departmentID: '' })}
            >
              <option value="">{translateUi('选择学院')}</option>
              {directory.compounds.map((item) => (
                <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>
              ))}
            </select>
          </label>
          <label>
            {translateUi('院系')}
            <select
              value={newClass.departmentID}
              onChange={(event) => setNewClass({ ...newClass, departmentID: event.target.value })}
            >
              <option value="">{translateUi('选择院系')}</option>
              {departmentsForCompound.map((item) => (
                <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>
              ))}
            </select>
          </label>
          <label>
            {translateUi('班级编号')}
            <input
              inputMode="numeric"
              value={newClass.classID}
              onChange={(event) => setNewClass({ ...newClass, classID: event.target.value })}
            />
          </label>
          <div className="school-setup-actions full-row">
            <button type="submit" className="primary-action" disabled={pending}>{translateUi('添加班级')}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function RecordList({ rows, empty }) {
  if (!rows.length) return <p className="school-setup-empty">{empty}</p>
  return (
    <div className="school-setup-records">
      {rows.map((row) => (
        <div key={row.key}>
          <span>
            <strong>{row.title}</strong>
            {row.detail && <small>{row.detail}</small>}
          </span>
          <button type="button" className="quiet-action" onClick={row.onAction}>{row.action}</button>
        </div>
      ))}
    </div>
  )
}

function StudentsSection({ directory, onChanged, onError }) {
  const { getStudents, updateStudent, importStudents } = useSchoolDemo()
  const run = useRequest()
  const [filters, setFilters] = useState({ studentNumber: '', name: '', compoundID: '', departmentID: '', classID: '' })
  const [result, setResult] = useState({ items: [], total: 0, page: 1 })
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editing, setEditing] = useState(null)
  const [studentScope, setStudentScope] = useState({ compoundID: '', departmentID: '', classID: '' })
  const [csv, setCsv] = useState(null)
  const [csvReport, setCsvReport] = useState(null)
  const [importResult, setImportResult] = useState(null)
  const csvInput = useRef(null)

  const load = useCallback(async (page = 1, signal) => {
    if (!signal) setLoading(true)
    try {
      const data = await getStudents(filters, page, pageSize, signal)
      setResult(data)
    } catch (requestError) {
      if (requestError.name !== 'AbortError') onError(requestError.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [filters, getStudents, onError])

  const initialReady = useInitialRequest(load)

  async function saveStudent(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const input = {
      ...(editing ? { studentID: editing.studentID } : {}),
      studentNumber: values.studentNumber,
      studentName: values.studentName,
      gender: values.gender,
      compoundID: Number(values.compoundID),
      departmentID: Number(values.departmentID),
      classID: Number(values.classID),
      userName: values.userName,
      password: values.password,
    }
    const errors = validateStudentInput(input, directory, { account: !editing })
    if (errors.length) {
      onError(errors[0])
      return
    }
    setPending(true)
    try {
      await run(() => updateStudent(editing ? 'update_student' : 'create_student', input))
      form.reset()
      setEditing(null)
      setStudentScope({ compoundID: '', departmentID: '', classID: '' })
      onChanged(editing ? translateUi('学生资料已更新。') : translateUi('学生已添加。'))
      await load(result.page)
    } catch (requestError) {
      onError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  async function inspectCsv(file) {
    try {
      validateCsvFile(file)
      const text = await readUtf8File(file)
      const report = validateStudentCsv(text, directory)
      setCsv({ file })
      setCsvReport(report)
      setImportResult(null)
      onError('')
    } catch (requestError) {
      setCsv(null)
      setCsvReport(null)
      onError(requestError.message)
    }
  }

  async function importCsv() {
    if (!csv || !csvReport || csvReport.errors.length) {
      onError(translateUi('请先修正所有 CSV 错误，尚未发送任何记录。'))
      return
    }
    setPending(true)
    try {
      const response = await run(() => importStudents(csv.file))
      setImportResult(response.data)
      setCsv(null)
      setCsvReport(null)
      if (csvInput.current) csvInput.current.value = ''
      onChanged(translateUi('CSV 导入完成。'))
      await load(1)
    } catch (requestError) {
      const errors = requestError.details?.errors
      if (Array.isArray(errors)) {
        setImportResult({ created: 0, updated: 0, skipped: 0, errors })
        onError(translateUi('CSV 校验未通过，未写入任何记录。'))
      } else {
        onError(requestError.message)
      }
    } finally {
      setPending(false)
    }
  }

  const departments = directory.departments.filter(
    (item) => !filters.compoundID || item.compoundID === Number(filters.compoundID),
  )
  const classes = directory.classes.filter(
    (item) =>
      (!filters.compoundID || item.compoundID === Number(filters.compoundID)) &&
      (!filters.departmentID || item.departmentID === Number(filters.departmentID)),
  )
  const editDepartments = directory.departments.filter(
    (item) => !studentScope.compoundID || item.compoundID === Number(studentScope.compoundID),
  )
  const editClasses = directory.classes.filter(
    (item) =>
      (!studentScope.compoundID || item.compoundID === Number(studentScope.compoundID)) &&
      (!studentScope.departmentID || item.departmentID === Number(studentScope.departmentID)),
  )
  const pageCount = Math.max(1, Math.ceil(Number(result.total || 0) / pageSize))

  return (
    <div className="school-setup-stack">
      <section className="school-setup-card">
        <h3>{translateUi('查找学生')}</h3>
        <form className="school-setup-form" onSubmit={(event) => { event.preventDefault(); load(1) }}>
          <label>
            {translateUi('完整学号')}
            <input value={filters.studentNumber} onChange={(event) => setFilters({ ...filters, studentNumber: event.target.value })} />
          </label>
          <label>
            {translateUi('姓名关键词')}
            <input value={filters.name} onChange={(event) => setFilters({ ...filters, name: event.target.value })} />
          </label>
          <label>
            {translateUi('学院')}
            <select value={filters.compoundID} onChange={(event) => setFilters({ ...filters, compoundID: event.target.value, departmentID: '', classID: '' })}>
              <option value="">{translateUi('全部学院')}</option>
              {directory.compounds.map((item) => <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>)}
            </select>
          </label>
          <label>
            {translateUi('院系')}
            <select value={filters.departmentID} onChange={(event) => setFilters({ ...filters, departmentID: event.target.value, classID: '' })}>
              <option value="">{translateUi('全部院系')}</option>
              {departments.map((item) => <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>)}
            </select>
          </label>
          <label>
            {translateUi('班级')}
            <select value={filters.classID} onChange={(event) => setFilters({ ...filters, classID: event.target.value })}>
              <option value="">{translateUi('全部班级')}</option>
              {classes.map((item) => <option key={scopeKey(item)} value={scopeKey(item)}>{scopeLabel(item, directory)}</option>)}
            </select>
          </label>
          <div className="school-setup-actions full-row">
            <button type="submit" className="primary-action" disabled={loading}>{translateUi('查询')}</button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <div className="school-setup-card-head">
          <h3>{translateUi('学生名录')}</h3>
          <span>{translateUi('共 {1} 名学生', result.total || 0)}</span>
        </div>
        {loading || !initialReady ? (
          <div className="school-setup-loading compact" role="status" aria-label={translateUi('正在读取学生名录')}><span /><span /></div>
        ) : result.items.length ? (
          <div className="school-setup-table-wrap">
            <table>
              <thead><tr><th>{translateUi('学号')}</th><th>{translateUi('姓名')}</th><th>{translateUi('班级')}</th><th>{translateUi('账号状态')}</th><th>{translateUi('操作')}</th></tr></thead>
              <tbody>
                {result.items.map((student) => (
                  <tr key={student.studentID}>
                    <td>{student.studentNumber}</td>
                    <td>{student.studentName}</td>
                    <td>{scopeLabel(student, directory)}</td>
                    <td><span className={`school-account-state ${accountState(student.accountEnabled)}`}>{student.accountUserName ? (student.accountEnabled ? translateUi('已启用') : translateUi('已停用')) : translateUi('尚无账号')}</span></td>
                    <td><button type="button" className="quiet-action" onClick={() => {
                      setEditing(student)
                      setStudentScope({
                        compoundID: String(student.compoundID),
                        departmentID: String(student.departmentID),
                        classID: String(student.classID),
                      })
                    }}>{translateUi('编辑')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="school-setup-empty">{translateUi('没有符合条件的学生。')}</p>
        )}
        <div className="school-setup-pagination">
          <button type="button" className="quiet-action" disabled={result.page <= 1 || loading} onClick={() => load(result.page - 1)}>{translateUi('上一页')}</button>
          <span>{translateUi('第 {1} 页，共 {2} 页', result.page || 1, pageCount)}</span>
          <button type="button" className="quiet-action" disabled={result.page >= pageCount || loading} onClick={() => load(result.page + 1)}>{translateUi('下一页')}</button>
        </div>
      </section>

      <section className="school-setup-card">
        <h3>{editing ? translateUi('编辑学生资料') : translateUi('添加学生')}</h3>
        <form key={editing?.studentID || 'new'} className="school-setup-form" onSubmit={saveStudent}>
          <label>
            {translateUi('学号')}
            <input name="studentNumber" defaultValue={editing?.studentNumber} maxLength={STUDENT_LIMITS.studentNumber} />
          </label>
          <label>
            {translateUi('学生姓名')}
            <input name="studentName" defaultValue={editing?.studentName} maxLength={STUDENT_LIMITS.studentName} />
          </label>
          <label>
            {translateUi('性别')}
            <input name="gender" defaultValue={editing?.gender || ''} maxLength={STUDENT_LIMITS.gender} />
          </label>
          <label>
            {translateUi('学院')}
            <select name="compoundID" value={studentScope.compoundID} onChange={(event) => setStudentScope({ compoundID: event.target.value, departmentID: '', classID: '' })}>
              <option value="">{translateUi('选择学院')}</option>
              {directory.compounds.map((item) => <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>)}
            </select>
          </label>
          <label>
            {translateUi('院系')}
            <select name="departmentID" value={studentScope.departmentID} onChange={(event) => setStudentScope({ ...studentScope, departmentID: event.target.value, classID: '' })}>
              <option value="">{translateUi('选择院系')}</option>
              {editDepartments.map((item) => <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>)}
            </select>
          </label>
          <label>
            {translateUi('班级')}
            <select name="classID" value={studentScope.classID} onChange={(event) => setStudentScope({ ...studentScope, classID: event.target.value })}>
              <option value="">{translateUi('选择班级')}</option>
              {editClasses.map((item) => <option key={scopeKey(item)} value={item.classID}>{translateUi('{1} 班', item.classID)}</option>)}
            </select>
          </label>
          {!editing && (
            <>
              <label>
                {translateUi('账号用户名')}
                <input name="userName" maxLength={STUDENT_LIMITS.userName} autoComplete="off" />
              </label>
              <label>
                {translateUi('账号密码')}
                <input name="password" type="password" autoComplete="new-password" />
              </label>
            </>
          )}
          <div className="school-setup-actions full-row">
            {editing && <button type="button" className="quiet-action" onClick={() => {
              setEditing(null)
              setStudentScope({ compoundID: '', departmentID: '', classID: '' })
            }}>{translateUi('取消编辑')}</button>}
            <button type="submit" className="primary-action" disabled={pending}>{editing ? translateUi('保存学生资料') : translateUi('创建学生')}</button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>{translateUi('从 CSV 导入学生')}</h3>
        <p className="school-setup-help">{translateUi('请使用下方表头。学号按文本读取，保留开头的零。用户名和密码必须同时填写。')}</p>
        <code className="school-setup-code">{STUDENT_CSV_HEADERS.join(',')}</code>
        <label className="school-setup-file">
          {translateUi('CSV 文件')}
          <input ref={csvInput} type="file" accept=".csv,text/csv" onChange={(event) => inspectCsv(event.target.files?.[0])} />
        </label>
        {csvReport && (
          <div className="school-setup-report" role="status">
            <strong>{translateUi('已检查 {1} 行', csvReport.rowCount)}</strong>
            {csvReport.warnings.map((warning) => <p key={warning}>{warning}</p>)}
            {csvReport.errors.length > 0 && (
              <ul>{csvReport.errors.map((error) => <li key={`${error.line}-${error.message}`}>{translateUi('第 {1} 行 · {2}', error.line, error.message)}</li>)}</ul>
            )}
          </div>
        )}
        <div className="school-setup-actions">
          <button type="button" className="primary-action" disabled={!csv || !csvReport || csvReport.errors.length > 0 || pending} onClick={importCsv}>{translateUi('上传已校验的 CSV')}</button>
        </div>
        {importResult && (
          <div className={`school-setup-report ${importResult.errors?.length ? 'error' : 'success'}`} role="status">
            <strong>{translateUi('新增 {1} 条，更新 {2} 条，跳过 {3} 条', importResult.created, importResult.updated, importResult.skipped)}</strong>
            {importResult.errors?.length > 0 && <ul>{importResult.errors.map((error, index) => <li key={index}>{importErrorText(error)}</li>)}</ul>}
          </div>
        )}
      </section>
    </div>
  )
}

function AccountsSection({ directory, onChanged, onError }) {
  const { getStudents, updateStudent } = useSchoolDemo()
  const run = useRequest()
  const [result, setResult] = useState({ items: [], total: 0, page: 1 })
  const [loading, setLoading] = useState(true)
  const [pendingID, setPendingID] = useState(null)
  const [credentials, setCredentials] = useState({ studentID: '', userName: '', password: '' })
  const [reset, setReset] = useState({ studentID: '', password: '' })

  const load = useCallback(async (page = 1, signal) => {
    if (!signal) setLoading(true)
    try {
      setResult(await getStudents({}, page, pageSize, signal))
    } catch (requestError) {
      if (requestError.name !== 'AbortError') onError(requestError.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [getStudents, onError])

  const initialReady = useInitialRequest(load)

  async function execute(action, input, message) {
    const errors = validateAccountInput(action, input)
    if (errors.length) {
      onError(errors[0])
      return false
    }
    setPendingID(input.studentID)
    try {
      await run(() => updateStudent(action, input))
      onChanged(message)
      await load(result.page)
      return true
    } catch (requestError) {
      onError(requestError.message)
      return false
    } finally {
      setPendingID(null)
    }
  }

  const students = result.items
  const pageCount = Math.max(1, Math.ceil(Number(result.total || 0) / pageSize))

  return (
    <div className="school-setup-stack">
      <section className="school-setup-card">
        <h3>{translateUi('学生账号')}</h3>
        {loading || !initialReady ? (
          <div className="school-setup-loading compact" role="status" aria-label={translateUi('正在读取账号')}><span /><span /></div>
        ) : students.length ? (
          <div className="school-setup-table-wrap">
            <table>
              <thead><tr><th>{translateUi('学生')}</th><th>{translateUi('用户名')}</th><th>{translateUi('状态')}</th><th>{translateUi('操作')}</th></tr></thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.studentID}>
                    <td>{student.studentName} · {student.studentNumber}</td>
                    <td>{student.accountUserName || '—'}</td>
                    <td><span className={`school-account-state ${accountState(student.accountEnabled)}`}>{student.accountUserName ? (student.accountEnabled ? translateUi('已启用') : translateUi('已停用')) : translateUi('尚无账号')}</span></td>
                    <td>
                      <div className="school-setup-row-actions">
                        {!student.accountUserName && (
                          <button type="button" className="quiet-action" onClick={() => setCredentials({ studentID: String(student.studentID), userName: '', password: '' })}>{translateUi('创建账号')}</button>
                        )}
                        {student.accountUserName && (
                          <>
                            <button type="button" className="quiet-action" onClick={() => setReset({ studentID: String(student.studentID), password: '' })}>{translateUi('重置密码')}</button>
                            <button type="button" className="quiet-action" disabled={pendingID === student.studentID} onClick={() => execute(student.accountEnabled ? 'disable_account' : 'enable_account', { studentID: student.studentID }, student.accountEnabled ? translateUi('账号已停用。') : translateUi('账号已启用。'))}>
                              {student.accountEnabled ? translateUi('停用') : translateUi('启用')}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="school-setup-empty">{translateUi('暂无可管理账号的学生。')}</p>
        )}
        <div className="school-setup-pagination">
          <button type="button" className="quiet-action" disabled={result.page <= 1 || loading} onClick={() => load(result.page - 1)}>{translateUi('上一页')}</button>
          <span>{translateUi('第 {1} 页，共 {2} 页', result.page || 1, pageCount)}</span>
          <button type="button" className="quiet-action" disabled={result.page >= pageCount || loading} onClick={() => load(result.page + 1)}>{translateUi('下一页')}</button>
        </div>
      </section>

      {credentials.studentID && (
        <section className="school-setup-card">
          <h3>{translateUi('创建学生账号')}</h3>
          <form className="school-setup-form" onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            const input = { studentID: Number(credentials.studentID), userName: credentials.userName, password: credentials.password }
            if (await execute('activate_account', input, translateUi('账号已创建。'))) {
              form.reset()
              setCredentials({ studentID: '', userName: '', password: '' })
            }
          }}>
            <label>
              {translateUi('用户名')}
              <input value={credentials.userName} autoComplete="off" onChange={(event) => setCredentials({ ...credentials, userName: event.target.value })} />
            </label>
            <label>
              {translateUi('密码')}
              <input type="password" value={credentials.password} autoComplete="new-password" onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} />
            </label>
            <div className="school-setup-actions full-row">
              <button type="button" className="quiet-action" onClick={() => setCredentials({ studentID: '', userName: '', password: '' })}>{translateUi('取消')}</button>
              <button type="submit" className="primary-action" disabled={pendingID === Number(credentials.studentID)}>{translateUi('创建账号')}</button>
            </div>
          </form>
        </section>
      )}

      {reset.studentID && (
        <section className="school-setup-card">
          <h3>{translateUi('重置密码')}</h3>
          <form className="school-setup-form" onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            const input = { studentID: Number(reset.studentID), password: reset.password }
            if (await execute('reset_password', input, translateUi('密码已重置。'))) {
              form.reset()
              setReset({ studentID: '', password: '' })
            }
          }}>
            <label className="full-row">
              {translateUi('新密码')}
              <input type="password" value={reset.password} autoComplete="new-password" onChange={(event) => setReset({ ...reset, password: event.target.value })} />
            </label>
            <div className="school-setup-actions full-row">
              <button type="button" className="quiet-action" onClick={() => setReset({ studentID: '', password: '' })}>{translateUi('取消')}</button>
              <button type="submit" className="primary-action" disabled={pendingID === Number(reset.studentID)}>{translateUi('重置密码')}</button>
            </div>
          </form>
        </section>
      )}
      <p className="school-setup-help">{translateUi('密码仅在提交时发送，成功后会清空，页面不会保存密码。')}</p>
      <p className="school-setup-help">{translateUi('共 {1} 个班级，分属 {2} 个院系。', directory.classes.length, directory.departments.length)}</p>
    </div>
  )
}

function StatusSection() {
  const { getSystem, runtime } = useSchoolDemo()
  const [system, setSystem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (signal) => {
    if (!signal) setLoading(true)
    setError('')
    try {
      setSystem(await getSystem(signal))
    } catch (requestError) {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [getSystem])

  const initialReady = useInitialRequest(load)

  if (loading || !initialReady) return <div className="school-setup-loading" role="status" aria-label={translateUi('正在读取服务器状态')}><span /><span /><span /></div>
  if (error) return <div className="school-setup-card"><p className="school-setup-feedback error" role="alert">{error}</p><button type="button" className="quiet-action" onClick={() => load()}>{translateUi('重试')}</button></div>
  if (!system) return <p className="school-setup-empty">{translateUi('暂时无法读取服务器状态。')}</p>

  const checks = Array.isArray(system.checks) ? system.checks : []
  const facts = [
    [translateUi('服务状态'), system.status],
    [translateUi('版本'), system.version],
    [translateUi('学校编号'), system.schoolID],
    [translateUi('时区'), system.timezone || translateUi('未配置')],
    [translateUi('币种'), system.currency || translateUi('未配置')],
    [translateUi('公开地址'), system.publicBaseURL || translateUi('未配置')],
    [translateUi('数据库'), system.database],
    [translateUi('上传目录'), system.uploads],
    [translateUi('数据迁移'), system.migration],
    [translateUi('授权'), system.license?.status || translateUi('未知')],
    [translateUi('授权到期时间'), system.license?.expiresAt ? formatDate(system.license.expiresAt, runtime, { dateStyle: 'medium', timeStyle: 'short' }) : translateUi('长期有效')],
  ]

  return (
    <div className="school-setup-stack">
      <section className="school-setup-card">
        <h3>{translateUi('服务器')}</h3>
        <dl className="school-setup-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
        </dl>
      </section>
      <section className="school-setup-card">
        <h3>{translateUi('检查项')}</h3>
        {checks.length ? (
          <dl className="school-setup-facts">
            {checks.map((check) => (
              <div key={check.name}>
                <dt>{check.name}</dt>
                <dd>{check.status}{check.details?.length ? ` · ${JSON.stringify(check.details)}` : ''}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="school-setup-empty">{translateUi('暂无其他检查项。')}</p>
        )}
      </section>
      <section className="school-setup-card">
        <h3>{translateUi('授权功能')}</h3>
        {system.license?.features?.length ? (
          <ul className="school-setup-features">{system.license.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        ) : (
          <p className="school-setup-empty">{translateUi('暂无授权功能。')}</p>
        )}
      </section>
    </div>
  )
}
