/**
 * Утилиты типов данных NitrosBase.
 * Перенесены из старого проекта (common.js typemap / edit-table-content typePrecision)
 * как серверный контракт — не изобретать заново.
 */

/** Серверный маппинг {type}-{subtype} -> имя SQL-типа */
const TYPEMAP: Record<string, string> = {
  '1-0': 'varchar', '1-1': 'varchar', '1-2': 'varchar',
  '2-0': 'int', '2-1': 'int', '2-2': 'int',
  '3-0': 'bigint', '3-1': 'bigint', '3-2': 'bigint',
  '4-0': 'double', '4-1': 'double', '4-2': 'double',
  '5-0': 'datetime', '5-1': 'datetime', '5-2': 'datetime',
  '6-0': 'bit',
  '7-0': 'date', '7-1': 'date', '7-2': 'date',
  '9-0': 'varbinary', '9-1': 'binary', '9-2': 'varbinary',
  '10-0': 'nvarchar', '10-1': 'nchar', '10-2': 'nvarchar',
  '11-0': 'rowversion', '11-1': 'rowversion', '11-2': 'rowversion',
  '12-0': 'decimal', '12-1': 'decimal', '12-2': 'decimal',
}

/** Список типов для комбобокса при создании/редактировании колонки */
export const TYPES_ARR: string[] = [
  'bigint',
  'binary(50)',
  'bit',
  'char(10)',
  'date',
  'datetime',
  'datetime2(7)',
  'decimal(18,0)',
  'double',
  'int',
  'nvarchar(50)',
  'nchar(10)',
  'nvarchar(MAX)',
  'rowversion',
  'varbinary(50)',
  'varbinary(MAX)',
  'varchar(50)',
  'varchar(MAX)',
]

/** Поле таблицы в том виде, как его отдаёт сервер (cmd:8) */
export interface ServerField {
  name: string
  type: number
  subtype: number
  nullable: number
  linktable: string
  precision: number
  scale: number
  seed?: number
  increment?: number
  defaultvalue?: string
}

/**
 * Строковое представление типа поля: "int", "varchar(50)", "decimal(18,0)", ...
 */
export function typePrecision(fld: ServerField): string {
  let type = TYPEMAP[`${fld.type}-${fld.subtype}`] || 'unknown'
  let val = ''

  if (fld.precision !== 0 && fld.precision !== -1) {
    switch (+fld.type) {
      case 12:
        val = ` (${fld.precision},${fld.scale}) `
        break
      case 5:
        if (fld.precision === 7) {
          type = 'datetime'
          val = ` (${fld.precision}) `
        } else if (fld.precision === 3) {
          type = 'datetime'
          val = ''
        }
        break
      default:
        val = ` (${fld.precision}) `
        break
    }
  } else if (fld.precision === -1) {
    val = ' (max) '
  }

  return type + val
}

/** Валидация имени (как в старом CheckNameIsValid): только a-zA-Z0-9_ */
export function isNameValid(name: string): boolean {
  if (!name) return false
  const valid = 'abcdefghijklmnopqrstuvwxyz1234567890_ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (let i = 0; i < name.length; i++) {
    if (valid.indexOf(name.charAt(i)) === -1) return false
  }
  return true
}

/** DEFAULT-выражение для типа (перенесено из старого ScriptCreateTbl) */
function defaultValueExpr(fld: ServerField): string {
  if (!fld.defaultvalue) return ''
  switch (+fld.type) {
    case 5: // datetime
    case 7: // date
      return ` DEFAULT '${fld.defaultvalue}'`
    default:
      return ` DEFAULT N'${fld.defaultvalue}'`
  }
}

/**
 * Сгенерировать CREATE TABLE скрипт из полей (для контекстного меню "Create table").
 * Чистая замена монструозного switch из старого ScriptCreateTbl.
 */
export function buildCreateTableScript(tablename: string, fields: ServerField[]): string {
  const lines = fields.map((f) => {
    let line = `    [${f.name}] ${typePrecision(f)}`

    if (f.nullable === 0) line += ' NOT NULL'
    else line += ' NULL'

    line += defaultValueExpr(f)

    if (f.subtype === 1) {
      line += ' PRIMARY KEY'
    } else if (f.subtype === 2 && f.linktable) {
      line += `, FOREIGN KEY([${f.name}]) REFERENCES [${f.linktable}]`
    }

    if (f.increment && f.increment > 0) {
      line += ` IDENTITY(${f.seed || 1},${f.increment})`
    }

    return line
  })

  return `CREATE TABLE [${tablename}] (\n${lines.join(',\n')}\n);`
}
