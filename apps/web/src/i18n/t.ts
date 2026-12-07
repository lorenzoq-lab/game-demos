// t(): looks a key up in a dictionary and fills {name} placeholders. A missing
// key shows as itself, so it is seen and fixed rather than hidden.
export type Translate = (
  key: string,
  vars?: Readonly<Record<string, string | number>>
) => string;

export function translator(
  dictionary: Readonly<Record<string, string>>
): Translate {
  return (key, vars) => {
    const text = dictionary[key] ?? key;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match
    );
  };
}
