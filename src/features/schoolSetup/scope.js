import { translateUi } from '../../localization.js'

export function scopeKey(scope) {
  return `${scope.compoundID}/${scope.departmentID}/${scope.classID}`
}

export function scopeLabel(scope, directory) {
  const compound = directory.compounds.find((item) => item.compoundID === scope.compoundID)
  const department = directory.departments.find((item) => item.departmentID === scope.departmentID)
  return translateUi('{1} · {2} · {3} 班',
    compound?.compoundName || translateUi('未知学院'),
    department?.departmentName || translateUi('未知院系'),
    scope.classID)
}
