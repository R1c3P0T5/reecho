package service

import "testing"

func TestNestMarkdown(t *testing.T) {
	t.Parallel()
	for _, c := range []struct{ name, text, want string }{
		{"headings", "# Idea\n\n## Leak ##\n###### deep\n#hashtag", "### Idea\n\n#### Leak ##\n###### deep\n#hashtag\n"},
		{"headings that fit", "#### Idea\r\ntext\r\n", "#### Idea\r\ntext\n"},
		{"underlined headings", "Heap *use*\nafter free\n===\r\n\n- a\n---\nLeak\n---\n", "### Heap *use* after free\n\n- a\n---\n#### Leak\n"},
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

// What a writeup leaves open must not hide the next challenge.
func TestCloseHTML(t *testing.T) {
	t.Parallel()
	for text, want := range map[string]string{
		"<details>\n<summary>x</summary>\n\n`</details>`": "<details>\n<summary>x</summary>\n\n`</details>`\n\n</details>",
		"<details>\nx\n</details>":                        "<details>\nx\n</details>",
		"<div>\n<!-- a `<!--`\n\ntext -->":                "<div>\n&lt;!-- a `<!--`\n\ntext -->",
		"a <!-- b\nc --> d":                               "a <!-- b\nc --> d",
		"<!--\nx\n\ny\n-->":                               "<!--\nx\n\ny\n-->",
		"<details>\n<!--\nx\n-->\n</details>":             "<details>\n<!--\nx\n-->\n</details>",
		"<?php\necho 1;":                                  "<?php\necho 1;\n?>",
		"<details>\n\n```\nx":                             "<details>\n\n```\nx\n```\n\n</details>",
		"```\n<details>\n```":                             "```\n<details>\n```",
		// An open element, comment and fence, in each order.
		"<details>\n\n<!--\n\n```\nx":    "<details>\n\n&lt;!--\n\n```\nx\n```\n\n</details>",
		"<!--\n<details>\n\n```\nx":      "&lt;!--\n<details>\n\n```\nx\n```\n\n</details>",
		"<details>\n\n```\n<!--":         "<details>\n\n```\n<!--\n```\n\n</details>",
		"<details>\n\n<!--\n\n<!--\n~~~": "<details>\n\n&lt;!--\n\n&lt;!--\n~~~\n~~~\n\n</details>",
	} {
		if got := closeHTML(text + "\n"); got != want+"\n" {
			t.Errorf("%q became %q, want %q", text, got, want)
		}
	}
}
