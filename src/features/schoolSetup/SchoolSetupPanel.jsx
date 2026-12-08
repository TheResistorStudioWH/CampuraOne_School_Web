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
  ['organization', 'Organization'],
  ['students', 'Students'],
  ['accounts', 'Accounts'],
  ['status', 'Server status'],
]

const emptyDirectory = { campuses: [], compounds: [], departments: [], classes: [] }
const pageSize = 20

function useRequest() {
  const pending = useRef(false)
  return useCallback(async (operation) => {
    if (pending.current) throw new Error('Another request is still running.')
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
          <p className="eyebrow">Self-service administration</p>
          <h2 id="school-setup-heading">School setup</h2>
        </div>
        <button type="button" className="quiet-action" onClick={refresh} disabled={loading}>
          Refresh
        </button>
      </header>

      <div className="school-setup-tabs" role="tablist" aria-label="School setup sections">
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
          <div className="school-setup-loading" role="status" aria-label="Loading school setup">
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
        <h3>Campuses</h3>
        <RecordList
          empty="No campuses configured."
          rows={directory.campuses.map((item) => ({
            key: item.areaID,
            title: item.areaName,
            detail: item.areaAddress?.join(' · ') || 'No address',
            action: 'Edit',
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
            campus.areaID ? 'Campus updated.' : 'Campus created.',
            () => setCampus({ areaID: '', areaName: '', areaAddress: '' }),
          )
        }}>
          <label>
            Campus name
            <input
              value={campus.areaName}
              maxLength={100}
              onChange={(event) => setCampus({ ...campus, areaName: event.target.value })}
            />
          </label>
          <label className="full-row">
            Address lines
            <textarea
              value={campus.areaAddress}
              rows={3}
              onChange={(event) => setCampus({ ...campus, areaAddress: event.target.value })}
            />
          </label>
          <div className="school-setup-actions">
            {campus.areaID && (
              <button type="button" className="quiet-action" onClick={() => setCampus({ areaID: '', areaName: '', areaAddress: '' })}>
                Cancel edit
              </button>
            )}
            <button type="submit" className="primary-action" disabled={pending}>
              {campus.areaID ? 'Save campus' : 'Add campus'}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>Compounds</h3>
        <RecordList
          empty="No compounds configured."
          rows={directory.compounds.map((item) => ({
            key: item.compoundID,
            title: item.compoundName,
            action: 'Edit',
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
            compound.compoundID ? 'Compound updated.' : 'Compound created.',
            () => setCompound({ compoundID: '', compoundName: '' }),
          )
        }}>
          <label className="full-row">
            Compound name
            <input
              value={compound.compoundName}
              maxLength={100}
              onChange={(event) => setCompound({ ...compound, compoundName: event.target.value })}
            />
          </label>
          <div className="school-setup-actions">
            <button type="submit" className="primary-action" disabled={pending}>
              {compound.compoundID ? 'Save compound' : 'Add compound'}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>Departments</h3>
        <RecordList
          empty="No departments configured."
          rows={directory.departments.map((item) => ({
            key: item.departmentID,
            title: item.departmentName,
            detail: directory.compounds.find((compoundItem) => compoundItem.compoundID === item.compoundID)?.compoundName,
            action: 'Edit',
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
            department.departmentID ? 'Department updated.' : 'Department created.',
            () => setDepartment({ departmentID: '', compoundID: '', departmentName: '' }),
          )
        }}>
          <label>
            Compound
            <select
              value={department.compoundID}
              disabled={Boolean(department.departmentID)}
              onChange={(event) => setDepartment({ ...department, compoundID: event.target.value })}
            >
              <option value="">Choose compound</option>
              {directory.compounds.map((item) => (
                <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>
              ))}
            </select>
          </label>
          <label>
            Department name
            <input
              value={department.departmentName}
              maxLength={100}
              onChange={(event) => setDepartment({ ...department, departmentName: event.target.value })}
            />
          </label>
          <div className="school-setup-actions full-row">
            <button type="submit" className="primary-action" disabled={pending}>
              {department.departmentID ? 'Save department' : 'Add department'}
            </button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>Classes</h3>
        <RecordList
          empty="No classes configured."
          rows={directory.classes.map((item) => ({
            key: scopeKey(item),
            title: `Class ${item.classID}`,
            detail: scopeLabel(item, directory),
            action: 'Delete',
            onAction: () => submit(
              'delete_class',
              item,
              'Class deleted.',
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
            'Class created.',
            () => setNewClass({ compoundID: '', departmentID: '', classID: '' }),
          )
        }}>
          <label>
            Compound
            <select
              value={newClass.compoundID}
              onChange={(event) => setNewClass({ ...newClass, compoundID: event.target.value, departmentID: '' })}
            >
              <option value="">Choose compound</option>
              {directory.compounds.map((item) => (
                <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>
              ))}
            </select>
          </label>
          <label>
            Department
            <select
              value={newClass.departmentID}
              onChange={(event) => setNewClass({ ...newClass, departmentID: event.target.value })}
            >
              <option value="">Choose department</option>
              {departmentsForCompound.map((item) => (
                <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>
              ))}
            </select>
          </label>
          <label>
            Class ID
            <input
              inputMode="numeric"
              value={newClass.classID}
              onChange={(event) => setNewClass({ ...newClass, classID: event.target.value })}
            />
          </label>
          <div className="school-setup-actions">
            <button type="submit" className="primary-action" disabled={pending}>Add class</button>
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
      onChanged(editing ? 'Student updated.' : 'Student created.')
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
      onError('Fix every CSV error before uploading. No records were sent.')
      return
    }
    setPending(true)
    try {
      const response = await run(() => importStudents(csv.file))
      setImportResult(response.data)
      setCsv(null)
      setCsvReport(null)
      if (csvInput.current) csvInput.current.value = ''
      onChanged('CSV import completed.')
      await load(1)
    } catch (requestError) {
      const errors = requestError.details?.errors
      if (Array.isArray(errors)) {
        setImportResult({ created: 0, updated: 0, skipped: 0, errors })
        onError('CSV validation failed. No records were written.')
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
        <h3>Find students</h3>
        <form className="school-setup-form" onSubmit={(event) => { event.preventDefault(); load(1) }}>
          <label>
            Exact student number
            <input value={filters.studentNumber} onChange={(event) => setFilters({ ...filters, studentNumber: event.target.value })} />
          </label>
          <label>
            Name contains
            <input value={filters.name} onChange={(event) => setFilters({ ...filters, name: event.target.value })} />
          </label>
          <label>
            Compound
            <select value={filters.compoundID} onChange={(event) => setFilters({ ...filters, compoundID: event.target.value, departmentID: '', classID: '' })}>
              <option value="">All compounds</option>
              {directory.compounds.map((item) => <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>)}
            </select>
          </label>
          <label>
            Department
            <select value={filters.departmentID} onChange={(event) => setFilters({ ...filters, departmentID: event.target.value, classID: '' })}>
              <option value="">All departments</option>
              {departments.map((item) => <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>)}
            </select>
          </label>
          <label>
            Class
            <select value={filters.classID} onChange={(event) => setFilters({ ...filters, classID: event.target.value })}>
              <option value="">All classes</option>
              {classes.map((item) => <option key={scopeKey(item)} value={scopeKey(item)}>{scopeLabel(item, directory)}</option>)}
            </select>
          </label>
          <div className="school-setup-actions">
            <button type="submit" className="primary-action" disabled={loading}>Search</button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <div className="school-setup-card-head">
          <h3>Student directory</h3>
          <span>{result.total || 0} students</span>
        </div>
        {loading || !initialReady ? (
          <div className="school-setup-loading compact" role="status" aria-label="Loading students"><span /><span /></div>
        ) : result.items.length ? (
          <div className="school-setup-table-wrap">
            <table>
              <thead><tr><th>Student number</th><th>Name</th><th>Class</th><th>Account</th><th>Action</th></tr></thead>
              <tbody>
                {result.items.map((student) => (
                  <tr key={student.studentID}>
                    <td>{student.studentNumber}</td>
                    <td>{student.studentName}</td>
                    <td>{scopeLabel(student, directory)}</td>
                    <td><span className={`school-account-state ${accountState(student.accountEnabled)}`}>{student.accountUserName ? (student.accountEnabled ? 'Enabled' : 'Disabled') : 'No account'}</span></td>
                    <td><button type="button" className="quiet-action" onClick={() => {
                      setEditing(student)
                      setStudentScope({
                        compoundID: String(student.compoundID),
                        departmentID: String(student.departmentID),
                        classID: String(student.classID),
                      })
                    }}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="school-setup-empty">No students match these filters.</p>
        )}
        <div className="school-setup-pagination">
          <button type="button" className="quiet-action" disabled={result.page <= 1 || loading} onClick={() => load(result.page - 1)}>Previous</button>
          <span>Page {result.page || 1} of {pageCount}</span>
          <button type="button" className="quiet-action" disabled={result.page >= pageCount || loading} onClick={() => load(result.page + 1)}>Next</button>
        </div>
      </section>

      <section className="school-setup-card">
        <h3>{editing ? 'Edit student' : 'Add student'}</h3>
        <form key={editing?.studentID || 'new'} className="school-setup-form" onSubmit={saveStudent}>
          <label>
            Student number
            <input name="studentNumber" defaultValue={editing?.studentNumber} maxLength={STUDENT_LIMITS.studentNumber} />
          </label>
          <label>
            Student name
            <input name="studentName" defaultValue={editing?.studentName} maxLength={STUDENT_LIMITS.studentName} />
          </label>
          <label>
            Gender
            <input name="gender" defaultValue={editing?.gender || ''} maxLength={STUDENT_LIMITS.gender} />
          </label>
          <label>
            Compound
            <select name="compoundID" value={studentScope.compoundID} onChange={(event) => setStudentScope({ compoundID: event.target.value, departmentID: '', classID: '' })}>
              <option value="">Choose compound</option>
              {directory.compounds.map((item) => <option key={item.compoundID} value={item.compoundID}>{item.compoundName}</option>)}
            </select>
          </label>
          <label>
            Department
            <select name="departmentID" value={studentScope.departmentID} onChange={(event) => setStudentScope({ ...studentScope, departmentID: event.target.value, classID: '' })}>
              <option value="">Choose department</option>
              {editDepartments.map((item) => <option key={item.departmentID} value={item.departmentID}>{item.departmentName}</option>)}
            </select>
          </label>
          <label>
            Class
            <select name="classID" value={studentScope.classID} onChange={(event) => setStudentScope({ ...studentScope, classID: event.target.value })}>
              <option value="">Choose class</option>
              {editClasses.map((item) => <option key={scopeKey(item)} value={item.classID}>Class {item.classID}</option>)}
            </select>
          </label>
          {!editing && (
            <>
              <label>
                Account user name
                <input name="userName" maxLength={STUDENT_LIMITS.userName} autoComplete="off" />
              </label>
              <label>
                Account password
                <input name="password" type="password" autoComplete="new-password" />
              </label>
            </>
          )}
          <div className="school-setup-actions full-row">
            {editing && <button type="button" className="quiet-action" onClick={() => {
              setEditing(null)
              setStudentScope({ compoundID: '', departmentID: '', classID: '' })
            }}>Cancel edit</button>}
            <button type="submit" className="primary-action" disabled={pending}>{editing ? 'Save student' : 'Create student'}</button>
          </div>
        </form>
      </section>

      <section className="school-setup-card">
        <h3>Import students from CSV</h3>
        <p className="school-setup-help">Use this exact header row. Student numbers remain text, including leading zeros. User name and password must be provided together.</p>
        <code className="school-setup-code">{STUDENT_CSV_HEADERS.join(',')}</code>
        <label className="school-setup-file">
          CSV file
          <input ref={csvInput} type="file" accept=".csv,text/csv" onChange={(event) => inspectCsv(event.target.files?.[0])} />
        </label>
        {csvReport && (
          <div className="school-setup-report" role="status">
            <strong>{csvReport.rowCount} rows checked</strong>
            {csvReport.warnings.map((warning) => <p key={warning}>{warning}</p>)}
            {csvReport.errors.length > 0 && (
              <ul>{csvReport.errors.map((error) => <li key={`${error.line}-${error.message}`}>Line {error.line}: {error.message}</li>)}</ul>
            )}
          </div>
        )}
        <div className="school-setup-actions">
          <button type="button" className="primary-action" disabled={!csv || !csvReport || csvReport.errors.length > 0 || pending} onClick={importCsv}>Upload validated CSV</button>
        </div>
        {importResult && (
          <div className={`school-setup-report ${importResult.errors?.length ? 'error' : 'success'}`} role="status">
            <strong>Created {importResult.created}, updated {importResult.updated}, skipped {importResult.skipped}</strong>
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
        <h3>Student accounts</h3>
        {loading || !initialReady ? (
          <div className="school-setup-loading compact" role="status" aria-label="Loading accounts"><span /><span /></div>
        ) : students.length ? (
          <div className="school-setup-table-wrap">
            <table>
              <thead><tr><th>Student</th><th>User name</th><th>State</th><th>Actions</th></tr></thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.studentID}>
                    <td>{student.studentName} · {student.studentNumber}</td>
                    <td>{student.accountUserName || '—'}</td>
                    <td><span className={`school-account-state ${accountState(student.accountEnabled)}`}>{student.accountUserName ? (student.accountEnabled ? 'Enabled' : 'Disabled') : 'No account'}</span></td>
                    <td>
                      <div className="school-setup-row-actions">
                        {!student.accountUserName && (
                          <button type="button" className="quiet-action" onClick={() => setCredentials({ studentID: String(student.studentID), userName: '', password: '' })}>Create account</button>
                        )}
                        {student.accountUserName && (
                          <>
                            <button type="button" className="quiet-action" onClick={() => setReset({ studentID: String(student.studentID), password: '' })}>Reset password</button>
                            <button type="button" className="quiet-action" disabled={pendingID === student.studentID} onClick={() => execute(student.accountEnabled ? 'disable_account' : 'enable_account', { studentID: student.studentID }, student.accountEnabled ? 'Account disabled.' : 'Account enabled.')}>
                              {student.accountEnabled ? 'Disable' : 'Enable'}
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
          <p className="school-setup-empty">No students are available for account management.</p>
        )}
        <div className="school-setup-pagination">
          <button type="button" className="quiet-action" disabled={result.page <= 1 || loading} onClick={() => load(result.page - 1)}>Previous</button>
          <span>Page {result.page || 1} of {pageCount}</span>
          <button type="button" className="quiet-action" disabled={result.page >= pageCount || loading} onClick={() => load(result.page + 1)}>Next</button>
        </div>
      </section>

      {credentials.studentID && (
        <section className="school-setup-card">
          <h3>Create student account</h3>
          <form className="school-setup-form" onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            const input = { studentID: Number(credentials.studentID), userName: credentials.userName, password: credentials.password }
            if (await execute('activate_account', input, 'Account created.')) {
              form.reset()
              setCredentials({ studentID: '', userName: '', password: '' })
            }
          }}>
            <label>
              User name
              <input value={credentials.userName} autoComplete="off" onChange={(event) => setCredentials({ ...credentials, userName: event.target.value })} />
            </label>
            <label>
              Password
              <input type="password" value={credentials.password} autoComplete="new-password" onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} />
            </label>
            <div className="school-setup-actions full-row">
              <button type="button" className="quiet-action" onClick={() => setCredentials({ studentID: '', userName: '', password: '' })}>Cancel</button>
              <button type="submit" className="primary-action" disabled={pendingID === Number(credentials.studentID)}>Create account</button>
            </div>
          </form>
        </section>
      )}

      {reset.studentID && (
        <section className="school-setup-card">
          <h3>Reset password</h3>
          <form className="school-setup-form" onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            const input = { studentID: Number(reset.studentID), password: reset.password }
            if (await execute('reset_password', input, 'Password reset.')) {
              form.reset()
              setReset({ studentID: '', password: '' })
            }
          }}>
            <label className="full-row">
              New password
              <input type="password" value={reset.password} autoComplete="new-password" onChange={(event) => setReset({ ...reset, password: event.target.value })} />
            </label>
            <div className="school-setup-actions full-row">
              <button type="button" className="quiet-action" onClick={() => setReset({ studentID: '', password: '' })}>Cancel</button>
              <button type="submit" className="primary-action" disabled={pendingID === Number(reset.studentID)}>Reset password</button>
            </div>
          </form>
        </section>
      )}
      <p className="school-setup-help">Passwords are sent only when submitted. They are cleared after success and are never stored by this page.</p>
      <p className="school-setup-help">Organization scope: {directory.classes.length} classes across {directory.departments.length} departments.</p>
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

  if (loading || !initialReady) return <div className="school-setup-loading" role="status" aria-label="Loading server status"><span /><span /><span /></div>
  if (error) return <div className="school-setup-card"><p className="school-setup-feedback error" role="alert">{error}</p><button type="button" className="quiet-action" onClick={() => load()}>Retry</button></div>
  if (!system) return <p className="school-setup-empty">Server status is unavailable.</p>

  const checks = Array.isArray(system.checks) ? system.checks : []
  const facts = [
    ['Status', system.status],
    ['Version', system.version],
    ['School ID', system.schoolID],
    ['Timezone', system.timezone || 'Not configured'],
    ['Currency', system.currency || 'Not configured'],
    ['Public URL', system.publicBaseURL || 'Not configured'],
    ['Database', system.database],
    ['Uploads', system.uploads],
    ['Migration', system.migration],
    ['License', system.license?.status || 'Unknown'],
    ['License expiry', system.license?.expiresAt ? formatDate(system.license.expiresAt, runtime, { dateStyle: 'medium', timeStyle: 'short' }) : 'No expiry'],
  ]

  return (
    <div className="school-setup-stack">
      <section className="school-setup-card">
        <h3>Server</h3>
        <dl className="school-setup-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
        </dl>
      </section>
      <section className="school-setup-card">
        <h3>Checks</h3>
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
          <p className="school-setup-empty">No additional checks were returned.</p>
        )}
      </section>
      <section className="school-setup-card">
        <h3>License features</h3>
        {system.license?.features?.length ? (
          <ul className="school-setup-features">{system.license.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        ) : (
          <p className="school-setup-empty">No license features were returned.</p>
        )}
      </section>
    </div>
  )
}
