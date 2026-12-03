/**
 * يبني FormData (multipart) من object:
 * - أسماء الحقول PascalCase زي ما الـ API متوقع (nameAr → NameAr)
 * - المصفوفات بتتكرر (SubCategoryIds=1&SubCategoryIds=2)
 * - null / undefined بيتشالوا (عشان الصورة لو مش متبعتة في PUT تفضل زي ما هي)
 */
export function toFormData(fields: object): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) continue;
    const name = key.charAt(0).toUpperCase() + key.slice(1);
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      if (v === null || v === undefined) continue;
      fd.append(name, v instanceof Blob ? v : String(v));
    }
  }
  return fd;
}
