package service

import (
	"bytes"
	"path"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/renderer/html"
	xhtml "golang.org/x/net/html"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var describedPictures = []model.ChallengePicture{{Address: "/files/1/heap.png", SHA256: "aa", Format: "png"}}

func description(text string) string {
	challenge := model.Challenge{Description: text, Pictures: describedPictures}
	files := newPictureFiles()
	return descriptionMarkdown(challenge)(func(picture storedPicture) string {
		return "dir/" + files.add(picture)
	})
}

func TestDescriptionMarkdown(t *testing.T) {
	t.Parallel()
	for _, c := range []struct{ text, want string }{
		{"![x](/files/1/heap.png) ![y][h]\n\n[h]: </files/1/heap.png>", "![x](dir/heap.png) ![y](dir/heap.png)"},
		{`<img src="/files/1/heap.png" srcset="../up.png" alt="a]">`, `![a\]](dir/heap.png)`},
		{"Look!![x](../up.png) ![](https://other.example/a.png)", `Look\![x](../up.png) [picture](https://other.example/a.png)`},
		{"[![x](../up.png)](https://a.example)", "[x](https://a.example)"},
		{"[a](javascript:alert(1)) <a href=data:x>b</a> [c](ftp://c.example) [d](mailto:d@e.example)", "a b c [d](mailto:d@e.example)"},
		{`<a href="https://a.example/a(b)">site</a><script>x</script><!-- y --> 2<sup>64</sup>`, "[site](https://a.example/a%28b%29) 2^64"},
		{"<p>說明：<b>注意</b>：1 &lt; 2 &amp;lt;</p>\n<hr>\n<h2>T</h2>", "說明：**注意**：1 &lt; 2 &amp;lt;\n\n___\n\n#### T"},
		{"<pre><code>int a[1];\n\n  &lt;b&gt;</code></pre>", "```\nint a[1];\n\n  <b>\n```"},
		{"<table><tr><td>a<td>b</tr><tr><td colspan=9999999>1|2<td><b>x</b></table>", "| a | b |\n|---|---|\n| 1\\|2 | **x** |"},
		{"<p><code>a<br><img src=https://e.example/a.png>|b</code></p>\n\n`&lt;`", "`a |b`\n\n`&lt;`"},
		{"<p><b>高位元：</b>共</p>", "**高位元**：共"},
		{"連線：http://a.example/1aB_cD?x_y=1\n下一行", "連線：http://a.example/1aB_cD?x_y=1  \n下一行"},
		{"$$\nc &= |p-q| < 2^{9} \\\\\nd &= [a_1]\n$$", "$$\nc &= |p-q| < 2^{9} \\\\\nd &= [a_1]\n$$"},
		// The text stays as it is.
		{"題目 $x_1 \\cdot y_2$ 與 $$\\{a\\}_n$$", "題目 $x_1 \\cdot y_2$ 與 $$\\{a\\}_n$$"},
		{"| `a\\|b` | c |\n| :--- | ---: |\n| 1 | 2 |", "| `a\\|b` | c |\n|:--|--:|\n| 1 | 2 |"},
		{"3. a\n\n   ```html\n   <img src=x>\n   ```\n4. c", "3. a\n   \n   ```html\n   <img src=x>\n   ```\n4. c"},
	} {
		if got := description(strings.ReplaceAll(c.text, "\n", "\r\n")); got != c.want {
			t.Errorf("%q became %q, want %q", c.text, got, c.want)
		}
	}
}

// The organizers write the description, so it must not reach beyond its quote or make the document load anything.
func TestDescriptionStaysInItsQuote(t *testing.T) {
	t.Parallel()
	const remote = "https://remote.example/a.png"
	fragments := []string{
		"<pre>", "</pre>", "\n", "\n\n", "</blockquote><h3>x</h3>", "<table><tr><td>", "<select><option>", "<textarea>", "<title>",
		"<script>", "</script>", "<style>", "<!--", "-->", "<div title=\"", "\">", "<a href=\"" + remote + "\">", "</a>", "<code>",
		"</code>", "`", "``", "```", "~~~", "|", "\n| - | - |\n", "\\", "!", "[x](" + remote + ")", "![x](" + remote + ")", "[", "]",
		"<img src=" + remote + ">", "<img src=/files/1/heap.png>", "<video src=" + remote + ">", "<svg>", "<iframe src=" + remote + ">",
		"<p style='background:url(" + remote + ")'>", "[x]: " + remote + "\n", "- ", "> ", "    ", "\t", "1. ", "<b>", "</b>", "<li>",
		"# ", "\n---\n", "&lt;", "&#96;", "<", "<" + remote + ">", "**", "_", "x", " ", "^", ":", "(", ")", "<?php", "<![CDATA[", "<br>",
		"\uF002", "&#xF002;", "&#7;", "&#xE000;0&#xE000;", "$", "$$", "\n$$\n", "< ", "http://a.example/_", "www.",
	}
	texts := slices.Clone(fragments)
	for _, first := range fragments {
		for _, second := range fragments {
			texts = append(texts, first+second+"<img src="+remote+">", first+"\n"+second+"\n![x]("+remote+")")
		}
	}
	// A fixed walk through longer combinations.
	seed := uint32(1)
	for range 5000 {
		var text strings.Builder
		for range 9 {
			seed = seed*1664525 + 1013904223
			text.WriteString(fragments[int(seed>>8)%len(fragments)])
		}
		texts = append(texts, text.String())
	}
	commonMark := goldmark.New(goldmark.WithRendererOptions(html.WithUnsafe()))
	withTables := goldmark.New(goldmark.WithExtensions(extension.GFM), goldmark.WithRendererOptions(html.WithUnsafe()))
	for _, text := range texts {
		written := quoted(description(text)) + "\n[x] END\n"
		for _, renderer := range []goldmark.Markdown{commonMark, withTables} {
			var page bytes.Buffer
			if err := renderer.Convert([]byte(written), &page); err != nil {
				t.Fatal(err)
			}
			if problem := outsideQuote(page.String()); problem != "" {
				t.Fatalf("%q became %q: %s", text, written, problem)
			}
		}
	}
}

var markdownElements = regexp.MustCompile(`^(?:a|blockquote|br|code|del|em|h[1-6]|hr|img|input|li|ol|p|pre|strong|table|tbody|td|th|thead|tr|ul)$`)

// outsideQuote names what a page has besides one quote, the paragraph after it, and the elements of Markdown.
func outsideQuote(page string) string {
	if !strings.HasSuffix(page, "</blockquote>\n<p>[x] END</p>\n") {
		return "the text after the quote is " + page
	}
	tokens := xhtml.NewTokenizer(strings.NewReader(strings.TrimSuffix(page, "<p>[x] END</p>\n")))
	depth := 0
	for {
		kind := tokens.Next()
		token := tokens.Token()
		switch {
		case kind == xhtml.ErrorToken:
			return ""
		case kind == xhtml.CommentToken, kind == xhtml.DoctypeToken:
			return "HTML " + token.String()
		case kind == xhtml.TextToken:
			continue
		case !markdownElements.MatchString(token.Data):
			return "the element " + token.Data
		case token.Data == "blockquote" && kind == xhtml.StartTagToken:
			depth++
		case token.Data == "blockquote":
			depth--
		case depth == 0:
			return token.Data + " outside the quote"
		}
		for _, attribute := range token.Attr {
			if attribute.Key == "src" && path.Dir(attribute.Val) != "dir" {
				return "the picture " + attribute.Val
			}
		}
	}
}

// Each text takes many seconds without the guard that it is named after, and next to none with it.
func TestDescriptionGuardsBoundTime(t *testing.T) {
	for guard, text := range map[string]string{
		"maxParagraphMarks": strings.Repeat("[", 128<<10),
		"maxTableCells":     strings.Repeat("|a", 512) + "|\n" + strings.Repeat("|-", 512) + "|\n" + strings.Repeat("|b|\n", 3600),
		"maxElementDepth":   strings.Repeat("<ul><li>", 250) + strings.Repeat("a<br>", 3200),
	} {
		start := time.Now()
		description(text)
		if took := time.Since(start); took > 3*time.Second {
			t.Errorf("without %s: %s", guard, took)
		} else {
			t.Log(guard, took)
		}
	}
}
