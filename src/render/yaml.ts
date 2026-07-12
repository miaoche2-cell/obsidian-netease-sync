// YAML 值序列化,移植自 convert.py 的 yaml_str

const SPECIAL = /[:#[\]{},&*!|>%@`"']/;

/** 需要时给 YAML 标量值加引号并转义 */
export function yamlStr(v: string): string {
  if (v === "" || v == null) return "";
  const s = String(v);
  if (SPECIAL.test(s) || "-? ".includes(s[0])) {
    return '"' + s.replace(/"/g, '\\"') + '"';
  }
  return s;
}

/** 生成 YAML 列表行(多行),空数组返回空字符串 */
export function yamlList(items: string[], indent = "  "): string {
  if (!items || items.length === 0) return "";
  return items.map((x) => `${indent}- ${yamlStr(x)}`).join("\n");
}
