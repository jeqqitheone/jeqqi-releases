import yaml from "js-yaml";

// The editor saved arbitrary standard YAML tags with 4.1.0, including underscored
// !!int/!!float scalars. Preserve scalar resolution without changing the patched
// parser, merge handling, resource limits, or the original stored YAML text.
const types = (yaml as typeof yaml & { types: Record<"int" | "float", yaml.Type> }).types;
const numeric = [
  ["int", /^[-+]?(?:0|0b[01_]*[01]|0o[0-7_]*[0-7]|0x[\da-fA-F_]*[\da-fA-F]|[1-9](?:[\d_]*\d)?|0\d(?:[\d_]*\d)?)$/],
  ["float", /^(?:[-+]?[0-9][0-9_]*(?:\.[0-9_]*)?(?:[eE][-+]?[0-9]+)?|\.[0-9_]+(?:[eE][-+]?[0-9]+)?|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/],
] as const;
const scalars = numeric.map(([name, pattern]) => new yaml.Type(`tag:yaml.org,2002:${name}`, {
  kind: "scalar",
  resolve: (value: string | null) => value != null && pattern.test(value) && !value.endsWith("_"),
  construct: (value: string) => types[name].construct(value.replace(/_/g, "")),
}));
const schema = yaml.DEFAULT_SCHEMA.extend({ implicit: scalars, explicit: scalars });

export function loadFocusYaml(raw: string): unknown {
  return yaml.load(raw, { schema });
}
