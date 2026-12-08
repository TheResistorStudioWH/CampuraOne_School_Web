const text = (value) => String(value ?? '')

function optionalGender(input) {
  return text(input.gender).trim() ? { gender: text(input.gender).trim() } : {}
}

function id(input, key) {
  return Number(input[key])
}

function classScope(input) {
  const value = text(input.classID)
  if (/^\d+\/\d+\/\d+$/.test(value)) {
    const [compoundID, departmentID, classID] = value.split('/').map(Number)
    return { compoundID, departmentID, classID }
  }
  return {
    compoundID: id(input, 'compoundID'),
    departmentID: id(input, 'departmentID'),
    classID: id(input, 'classID'),
  }
}

function queryScope(filters) {
  const value = text(filters.classID)
  if (/^\d+\/\d+\/\d+$/.test(value)) {
    const [compoundID, departmentID, classID] = value.split('/').map(Number)
    return { compoundID, departmentID, classID }
  }
  return {
    compoundID: filters.compoundID,
    departmentID: filters.departmentID,
    classID: filters.classID,
  }
}

export function buildDirectoryRequest(action, input = {}) {
  switch (action) {
    case 'create_campus':
      return {
        action,
        areaName: text(input.areaName).trim(),
        ...(input.areaAddress === undefined ? {} : { areaAddress: input.areaAddress }),
      }
    case 'update_campus':
      return {
        action,
        areaID: id(input, 'areaID'),
        areaName: text(input.areaName).trim(),
        areaAddress: input.areaAddress,
      }
    case 'create_compound':
      return { action, compoundName: text(input.compoundName).trim() }
    case 'update_compound':
      return {
        action,
        compoundID: id(input, 'compoundID'),
        compoundName: text(input.compoundName).trim(),
      }
    case 'create_department':
      return {
        action,
        compoundID: id(input, 'compoundID'),
        departmentName: text(input.departmentName).trim(),
      }
    case 'update_department':
      return {
        action,
        departmentID: id(input, 'departmentID'),
        departmentName: text(input.departmentName).trim(),
      }
    case 'create_class':
    case 'delete_class': {
      const scope = classScope(input)
      return {
        action,
        ...scope,
      }
    }
    default:
      throw new Error(`Unsupported directory action: ${action}`)
  }
}

export function buildStudentRequest(action, input = {}) {
  switch (action) {
    case 'create_student':
      return {
        action,
        studentNumber: text(input.studentNumber),
        studentName: text(input.studentName).trim(),
        ...optionalGender(input),
        compoundID: id(input, 'compoundID'),
        departmentID: id(input, 'departmentID'),
        classID: id(input, 'classID'),
        ...(text(input.userName).trim() || input.password ? {
          userName: text(input.userName).trim(),
          password: input.password,
        } : {}),
      }
    case 'update_student':
      return {
        action,
        studentID: id(input, 'studentID'),
        studentNumber: text(input.studentNumber),
        studentName: text(input.studentName).trim(),
        ...optionalGender(input),
        compoundID: id(input, 'compoundID'),
        departmentID: id(input, 'departmentID'),
        classID: id(input, 'classID'),
      }
    case 'activate_account':
      return {
        action,
        studentID: id(input, 'studentID'),
        userName: text(input.userName).trim(),
        password: input.password,
      }
    case 'reset_password':
      return { action, studentID: id(input, 'studentID'), password: input.password }
    case 'disable_account':
    case 'enable_account':
      return { action, studentID: id(input, 'studentID') }
    default:
      throw new Error(`Unsupported student action: ${action}`)
  }
}

export function buildStudentQuery(filters = {}, page = 1, limit = 20) {
  const query = { page, limit }
  if (text(filters.studentNumber)) query.studentNumber = text(filters.studentNumber)
  if (text(filters.name).trim()) query.name = text(filters.name).trim()
  const scope = queryScope(filters)
  for (const key of ['compoundID', 'departmentID', 'classID']) {
    if (scope[key] !== undefined && scope[key] !== null && text(scope[key])) {
      query[key] = Number(scope[key])
    }
  }
  return query
}

export function buildCsvImportRequest(file) {
  return { action: 'import_csv', file }
}

export function omitImportSecrets(value) {
  if (Array.isArray(value)) return value.map(omitImportSecrets)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'password')
      .map(([key, item]) => [key, omitImportSecrets(item)]),
  )
}
