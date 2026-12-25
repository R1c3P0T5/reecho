package service

import "testing"

func TestNestMarkdown(t *testing.T) {
	for _, c := range []struct{ name, text, want string }{
		{"headings", "# Idea\n\n## Leak ##\n###### deep\n#hashtag", "### Idea\n\n#### Leak ##\n###### deep\n#hashtag\n"},
		{"headings that fit", "#### Idea\r\ntext\r\n", "#### Idea\r\ntext\n"},
		{"comment in code", "```sh\n# not a heading\n```", "```sh\n# not a heading\n```\n"},
		{"open fence", "~~~~\n```\n# x\n~~~", "~~~~\n```\n# x\n~~~\n~~~~\n"},
		{"open fence in a list", "1. run\n\n   ```\n   # x", "1. run\n\n   ```\n   # x\n   ```\n"},
		{"fence on a list marker", "- ```\n  code\n  ```\ntext", "- ```\n  code\n  ```\ntext\n"},
		{"fence that its list ends", "- a\n\n  ```\n  code\n\n# Next", "- a\n\n  ```\n  code\n\n### Next\n"},
		{"backticks in text", "``` a`b\n# x", "``` a`b\n### x\n"},
		{"open comment", "<!-- todo\n# x", "<!-- todo\n# x\n-->\n"},
		{"open script", "<script>\nalert(1)", "<script>\nalert(1)\n</script>\n"},
	} {
		if got := nestMarkdown(c.text, 3); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}
