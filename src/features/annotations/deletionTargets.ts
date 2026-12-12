import { Annotation, LyricLine, SymbolDefinition, TextRange } from '@/domain/models';

// 追加用の選択はそのまま残し、削除は保存済みのID単位で指定する。
export function deletionTargets(line: LyricLine, selection?: TextRange, editingId?: string) {
  return line.annotations.filter((a) => {
    if (a.id === editingId || a.targetType === 'line') return true;
    if (!selection || a.status !== 'valid') return false;
    if (a.targetType === 'boundary') {
      const index = a.boundary?.index;
      return index !== undefined && selection.start <= index && index <= selection.end;
    }
    return !!a.range && a.range.start < selection.end && selection.start < a.range.end;
  });
}

export function deletionLabel(a: Annotation, text: string, symbols: SymbolDefinition[]): string {
  const symbol = symbols.find((s) => s.id === a.symbolId);
  const name = a.highlight?.label ?? (a.customText || (symbol ? `${symbol.symbol} ${symbol.name}` : '未登録の記号'));
  const index = a.boundary?.index;
  const location = a.status === 'needs-review' ? '要確認' : a.targetType === 'boundary' && index !== undefined
    ? index === 0 ? '行頭' : index === text.length ? '行末' : `${Array.from(text.slice(0, index)).slice(-2).join('')}｜${Array.from(text.slice(index)).slice(0, 2).join('')}`
    : a.targetType === 'line' ? '行全体' : a.highlight ? '色分け' : '文字の上';
  return `${name}（${location}）`;
}
