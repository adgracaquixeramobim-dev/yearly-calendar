export const DEPARTMENTS = [
  { value: 'MIS', label: 'Missão' },
  { value: 'JOV', label: 'Jovens' },
  { value: 'SEN', label: 'Senhoras' },
  { value: 'INF', label: 'Infantil' },
  { value: 'EBD', label: 'Escola Bíblica Dominical' },
  { value: 'FAM', label: 'Família' },
  { value: 'ASO', label: 'Assistência Social' },
  { value: 'VAR', label: 'Varões' },
];

/** Full department name; a code that is not in the list is shown as it is. */
export function departmentLabel(code?: string): string | undefined {
  if (!code) return undefined;
  return DEPARTMENTS.find((department) => department.value === code)?.label ?? code;
}
