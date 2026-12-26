import type { AiToolCallRecord } from '@/ai/types'
import { t } from '@/core/i18n'

export function actionLabel(call: AiToolCallRecord): string {
  switch (call.name) {
    case 'read_map':
      switch (call.arguments?.action) {
        case 'audit': return t('检查线网结构')
        case 'line': return t('查看线路信息')
        case 'objects': return t('查看地图对象')
        default: return t('读取地图')
      }
    case 'query_map_script':
    case 'run_map_script': {
      // The result summary can contain diagnostics. Only use the requested action label.
      const summary = call.arguments?.summary
      const text = typeof summary === 'string' ? summary.trim() : ''
      if (!text || text.length > 80 || /[\r\n{}[\]_`<>;=]|\w+\s*\(|\b(?:script|javascript|json|function|const|await)\b/i.test(text))
        return call.name === 'query_map_script' ? t('分析地图数据') : t('编辑地图')
      return text
    }
    case 'inspect_label_layout': return t('检查标签布局')
    case 'capture_viewport': return t('截取当前视图')
    default: return call.mutates ? t('编辑地图') : t('查看地图信息')
  }
}
