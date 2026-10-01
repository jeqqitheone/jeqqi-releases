# Focus Mode YAML compatibility

The active application has two YAML consumers:

- `src/frontend/settings.tsx`: the Focus Mode textarea validates a single document, then saves its original text to `jeqqi.preferences.focus_mode_config` and `focus_mode_config`.
- `src/frontend/hooks/useFocusMode.ts`: reads local or authenticated preferences and storage updates. A section is hidden only when its value is exactly boolean `false`; disabling Focus Mode shows all sections.

Both consumers use `loadFocusYaml` in `src/frontend/utils/focus-yaml.ts`. No application code dumps YAML. The two generated defaults are literal block mappings containing `true`/`false`, with the existing section names `header`, `stats`, `breakFraction`, `resetSession`, `history`, `helpText`, and `footer`.

The recommended configuration is a top-level `sections` mapping with boolean values. Existing validation is permissive: Settings requires a top-level object with truthy `sections`, while the hook additionally requires `sections` to be an object. This pass does not tighten either validator. Missing entries are visible; unknown fields are ignored for visibility and the original document text is preserved. Previously accepted arrays remain accepted. Invalid documents cannot overwrite the saved Settings configuration; the hook retains its existing default/last-valid behavior.

The editable YAML supports block/flow mappings, JSON syntax, comments, CRLF, quoted keys/values, case variants of booleans, anchors, aliases, merges, directives, document markers, and standard YAML tags. Quoted `false`, `yes`/`no`/`on`/`off`, null, and numeric values do not hide a section. Multiple documents, duplicate keys, malformed syntax, unknown custom tags, and executable JavaScript tags are rejected.

`1_000` was not an advertised numeric preference and no app calculation consumes YAML numbers. However, the unrestricted editor did accept and persist ordinary and explicitly tagged numeric scalars with js-yaml 4.1.0. For example, `sections: { header: true, stats: false }` followed by `metadata: !!int 1_000` saved successfully. Stock 4.3.2 rejects this document and the hook then uses its defaults. Repository fixtures do not establish whether a particular user stored this syntax; the compatibility obligation follows from the demonstrated editor save/load path.

The shared schema preserves 4.1.0 integer/float scalar resolution, including underscores in decimal, binary, octal, hexadecimal, and floating-point mantissas. It also preserves explicit `!!int`/`!!float` tags. Underscores in exponents such as `1e1_0` remain strings when implicit and invalid with `!!float`; quoted scalars and `!!str` are unchanged. Scalar constructors belong to the installed, patched 4.3.2 package. Underscores are removed only from already-validated numeric scalars, never from the YAML text, comments, strings, or persisted data.

The schema does not replace the YAML parser, mapping/merge handling, or other tags. Patched prototype protection, ordered-map validation, the nesting limit (100), merge sequence limit (100 sources), and total merge budget (10,000 units, including empty sources) remain active. Documents exceeding these safety limits are rejected; this pass does not bypass security limits to reproduce the old unbounded parser.

Dependency: js-yaml is pinned to 4.3.2. The YAML quals exercise the real Settings save path, the real hook, local/authenticated preference loading, storage updates, raw backup/restore/reload, invalid input handling, and retained parser protections. The same 65 behavior quals passed on 4.1.0, failed in 12 places on stock 4.3.2, and passed after the scalar compatibility schema was added. Seven additional syntax/security quals bring YAML coverage to 72. A separate deterministic comparison of 24,048 implicit/explicit scalar cases against an isolated 4.1.0 installation found no differences with the shared schema.
