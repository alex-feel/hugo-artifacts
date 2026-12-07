{{- /* The Markdown twin of a regular page that asks for one in its front
       matter (outputs: ['html', 'markdown']). Rendering .RenderShortcodes
       rather than .Content is what selects the module's
       github-profile.markdown.md variant over its HTML entry template, as
       home.markdown.md does for the home page. */ -}}
{{ .RenderShortcodes }}
