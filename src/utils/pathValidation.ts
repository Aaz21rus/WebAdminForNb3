/**
 * Валидация путей для диалогов WebAdmin.
 *
 * ПУТИ ПРИНАДЛЕЖАТ СЕРВЕРУ (NitrosBase Administrative Server), а не браузеру.
 * Браузер не знает ОС сервера (Windows/Linux) и файловую систему, поэтому:
 *   - проверяем ТОЛЬКО формат (общие для Win/Linux правила);
 *   - существование пути и права доступа проверяет сервер (resp.err / resp.msg);
 *   - предупреждаем, но не блокируем жёстко там, где не уверены.
 *
 * Возвращает { error, warning } — пустые строки означают "всё в порядке".
 */

/** Символы, недопустимые в путях на ЛЮБОЙ ОС (Windows: < > : " / \ | ? *; Unix: NUL и /)
 *  Но '/' и '\\' — это разделители (разрешены), ':' — допустим в Windows-диске C:.
 *  Поэтому жёстко запрещаем только то, что запрещено ВЕЗДЕ. */
const INVALID_PATH_CHARS = /[<>"|?*\u0000-\u001f]/

/** Путь вида C:\... или C:/... (Windows с буквой диска) */
const WIN_DRIVE_PATH = /^[A-Za-z]:[\\/]/

/** Путь вида /home/... или /var/... (Unix, абсолютный) */
const UNIX_ABS_PATH = /^\/(?!\/)/

/** Путь вида \\server\share\... (Windows UNC) */
const UNC_PATH = /^(\\\\|\/\/)[^\\/]+[\\/][^\\/]+/

/** Расширение бэкапа (для Restore), если сервер требует .bak */
const BACKUP_EXT = '.bak'

export interface PathValidationResult {
  error: string
  warning: string
}

/**
 * Проверить путь на общую корректность формата.
 * @param path путь пользователя (уже trim'нутый)
 * @param opts опции проверки
 */
export function validatePath(
  path: string,
  opts: {
    /** Поле обязательно? (по умолчанию true) */
    required?: boolean
    /** Требовать расширение .bak (для Restore)? */
    requireBackupExt?: boolean
    /** Имя поля для сообщений об ошибке */
    fieldName?: string
  } = {},
): PathValidationResult {
  const { required = true, requireBackupExt = false, fieldName = 'Path' } = opts
  const result: PathValidationResult = { error: '', warning: '' }

  // 1. Не пусто
  if (!path) {
    if (required) result.error = `Enter ${fieldName.toLowerCase()}`
    return result
  }

  // 2. Запрещённые символы (общие для всех ОС)
  if (INVALID_PATH_CHARS.test(path)) {
    result.error = `Invalid characters in path: < > " | ? * and control characters are not allowed`
    return result
  }

  // 3. Control-символы отдельно (включая переносы строк)
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    result.error = 'Path contains control characters'
    return result
  }

  // 4b. Ложный UNC: путь начинается с \\, но не похож на настоящий UNC (\\server\share\...)
  //     На Windows такой путь может быть принят за сетевой ресурс (долгий таймаут).
  if ((path.startsWith('\\\\') || path.startsWith('//')) && !UNC_PATH.test(path)) {
    result.warning =
      'The path uses a double / or \\ separator at the beginning.'
  }

  // 5. Смешанные разделители — предупреждение
  if (path.includes('\\') && path.includes('/')) {
    result.warning = 'Path mixes \\ and / separators. Consider using one style.'
  }

  // 6. Хвостовые разделители — убрать (возвращаем в warning, сервер сам решит)
  if (/[\\/]+$/.test(path)) {
    result.warning = result.warning || 'Path ends with a separator. It will be trimmed.'
  }

  // 7. Расширение .bak для Restore
  if (requireBackupExt && !path.toLowerCase().endsWith(BACKUP_EXT)) {
    result.error = `Backup file must have .bak extension`
    return result
  }

  return result
}

/** Нормализовать путь: убрать хвостовые разделители, не трогая остальное */
export function normalizePath(path: string): string {
  // Если это UNC (\\server\share) — сохраняем двойной слеш в начале,
  // схлопываем дубли ТОЛЬКО после \\server\share\
  const uncMatch = path.match(/^\\\\[^\\/]+[\\/]/)
  if (uncMatch) {
    const prefix = uncMatch[0]
    const rest = path.slice(prefix.length)
    return prefix + rest.replace(/([\\/])\1+/g, '$1').replace(/[\\/]+$/, '')
  }
  // Обычный путь: схлопываем двойные разделители + убираем хвостовые
  return path.replace(/([\\/])\1+/g, '$1').replace(/[\\/]+$/, '')
}
