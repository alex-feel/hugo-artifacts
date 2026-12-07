{{- /* The Markdown twin of the home page. Rendering .RenderShortcodes rather
       than .Content is what selects the module's github-profile.markdown.md
       variant over its HTML entry template. */ -}}
{{ .RenderShortcodes }}
