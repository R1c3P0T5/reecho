package service

import (
	"bytes"
	"crypto/rand"
	"fmt"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/JohannesKaufmann/html-to-markdown/v2/converter"
	"github.com/JohannesKaufmann/html-to-markdown/v2/marker"
	"github.com/JohannesKaufmann/html-to-markdown/v2/plugin/base"
	"github.com/JohannesKaufmann/html-to-markdown/v2/plugin/commonmark"
	"github.com/JohannesKaufmann/html-to-markdown/v2/plugin/table"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	goldmarkhtml "github.com/yuin/goldmark/renderer/html"
	"golang.org/x/net/html"
	"golang.org/x/net/html/atom"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// Each level of lists and quotes repeats the lines below it, so that a short text can grow to many megabytes.
const maxElementDepth = 40

// The parser compares these marks of a paragraph with each other, and a long text of them alone takes it seconds.
const maxParagraphMarks = 2000

// Every row of a table gets all the columns of its header, so that a short text can make millions of cells.
const maxTableCells = 20000

var (
	lineEnds = strings.NewReplacer("\r\n", "\n", "\r", "\n")
	// The converter marks lines of code and characters to escape with these, and replaces or drops them at the end.
	converterMarks = strings.NewReplacer(string(marker.MarkerCodeBlockNewline), "", string(marker.MarkerEscaping), "")
	// Math, which the converter would escape.
	displayMath = regexp.MustCompile(`(?m)(^ {0,3})(\$\$[^$]+\$\$)[ \t]*$`)
	inlineMath  = regexp.MustCompile(`(^|[^!-~]|\()(\$\$?[^\s$](?:[^$\n]*[^\s$])?\$\$?)`)
	// What could start HTML, code, a link, a picture or a reference, and a blank line.
	unsafeInMath = regexp.MustCompile(`<(?:[^\s\d=]|$)|\x60|~~~|!\[|\][(:]|\n[ \t]*\n`)
	tableStart   = regexp.MustCompile(`(?im)<t[dh]|^[ \t>]*(?:\|[-: \t|]*-|:?-+[ \t]*[:|][-: \t|]*$|:-)`)
	// An address up to a "_" that could open an emphasis, which is one that follows no letter or digit.
	plainAddress = regexp.MustCompile(`(?i)(?:https?://|www\.)(?:[a-z0-9]_*|[-./?#=&%+,;:@'])+`)
	// The converter leaves these as they are in an address.
	addressMarks    = strings.NewReplacer("`", "%60", `\`, "%5C")
	bareAddress     = regexp.MustCompile(`(?i)(://|www\.)\S*$`)
	codeClass       = regexp.MustCompile(`^language-[\w+#.-]+$`)
	codeLanguage    = regexp.MustCompile(`^[\w+#.-]+$`)
	descriptionHTML = goldmark.New(goldmark.WithExtensions(
		extension.NewTable(extension.WithTableCellAlignMethod(extension.TableCellAlignAttribute))),
		// The web app shows a single line break too.
		goldmark.WithRendererOptions(goldmarkhtml.WithUnsafe(), goldmarkhtml.WithHardWraps()))
	htmlConverter = newHTMLConverter()
)

func newHTMLConverter() *converter.Converter {
	made := converter.NewConverter(converter.WithPlugins(
		base.NewBasePlugin(),
		// The comment between two lists would be HTML.
		commonmark.NewCommonmarkPlugin(commonmark.WithListEndComment(false), commonmark.WithHorizontalRule("___")),
		table.NewTablePlugin(table.WithHeaderPromotion(true), table.WithCellPaddingBehavior(table.CellPaddingBehaviorMinimal)),
	))
	made.Register.RendererFor("blockquote", converter.TagTypeBlock, renderQuote, converter.PriorityEarly)
	return made
}

// descriptionMarkdown writes the description anew for a quote in a document. It is rendered to HTML and converted
// back, so that no HTML of its own reaches beyond the quote. The returned function gives the text for one document:
// a stored picture gets the address that the document has for it, and every other one becomes a link, so that the
// document loads nothing from elsewhere.
func descriptionMarkdown(challenge model.Challenge) func(addressOf func(storedPicture) string) string {
	text := lineEnds.Replace(challenge.Description)
	// asCode shows a text that cannot be converted as it is.
	asCode := func() func(func(storedPicture) string) string {
		code := codeBlock("", text)
		return func(func(storedPicture) string) string { return code }
	}
	if isSlowToParse(text) {
		return asCode()
	}
	kept := newShield()
	table := tableStart.MatchString(text)
	shielded := text
	for _, math := range []*regexp.Regexp{displayMath, inlineMath} {
		shielded = math.ReplaceAllStringFunc(shielded, func(found string) string {
			parts := math.FindStringSubmatch(found)
			if !isSafeMath(parts[2], table) {
				return found
			}
			return parts[1] + kept.hold(parts[2]) + found[len(parts[1])+len(parts[2]):]
		})
	}
	var page bytes.Buffer
	if err := descriptionHTML.Convert([]byte(shielded), &page); err != nil {
		return asCode()
	}
	stored := map[string]storedPicture{}
	for _, picture := range challenge.Pictures {
		stored[strings.TrimPrefix(picture.Address, "./")] = storedPicture{
			name: path.Base(picture.Address), hash: picture.SHA256, format: picture.Format, at: challenge.UpdatedAt,
			width: picture.Width, height: picture.Height,
		}
	}
	return func(addressOf func(storedPicture) string) string {
		// It fails on elements nested too deep.
		document, err := html.Parse(bytes.NewReader(page.Bytes()))
		if err != nil || isDeeper(document, maxElementDepth) {
			return codeBlock("", text)
		}
		prepareDescription(document, kept.hold, func(address string) (string, bool) {
			picture, ok := namedPicture(stored, strings.TrimPrefix(address, "./"))
			if !ok {
				return "", false
			}
			return addressOf(picture), true
		})
		written, err := htmlConverter.ConvertNode(document)
		if err != nil {
			return codeBlock("", text)
		}
		return kept.restore(string(written))
	}
}

// shield keeps texts from the converter. Its mark cannot be guessed, so that no description can name one.
type shield struct {
	mark  string
	held  *regexp.Regexp
	texts []string
}

func newShield() *shield {
	mark := "\uE000" + rand.Text()
	return &shield{mark: mark, held: regexp.MustCompile(mark + `(\d+)\x{E000}`)}
}

func (s *shield) hold(text string) string {
	s.texts = append(s.texts, text)
	return s.mark + strconv.Itoa(len(s.texts)-1) + "\uE000"
}

func (s *shield) restore(written string) string {
	return s.held.ReplaceAllStringFunc(written, func(placeholder string) string {
		number, _ := strconv.Atoi(placeholder[len(s.mark) : len(placeholder)-len("\uE000")])
		return s.texts[number]
	})
}

// isSafeMath reports whether the math can be written as it is. A "|" would add a cell to a table, and a bracket
// without its other one could make a link with the text around.
func isSafeMath(math string, table bool) bool {
	open := 0
	for _, c := range math {
		switch {
		case c == '[':
			open++
		case c == ']' && open > 0:
			open--
		case c == ']', c == '|' && table:
			return false
		}
	}
	return open == 0 && !unsafeInMath.MatchString(math)
}

func isDeeper(node *html.Node, depth int) bool {
	for child := range node.ChildNodes() {
		if depth == 0 || isDeeper(child, depth-1) {
			return true
		}
	}
	return false
}

func isSlowToParse(text string) bool {
	cells := 0
	for paragraph := range strings.SplitSeq(text, "\n\n") {
		if strings.Count(paragraph, "[")+strings.Count(paragraph, "*")+strings.Count(paragraph, "_") > maxParagraphMarks {
			return true
		}
		lines, columns := 0, 0
		for line := range strings.SplitSeq(paragraph, "\n") {
			lines, columns = lines+1, max(columns, strings.Count(line, "|"))
		}
		cells += lines * columns
	}
	return cells > maxTableCells
}

// prepareDescription changes what the converter would not write as the export needs it.
func prepareDescription(document *html.Node, hold func(string) string, picture func(address string) (string, bool)) {
	var elements []*html.Node
	// textBefore is the text that comes right before an element.
	textBefore := map[*html.Node]string{}
	var texts []*html.Node
	highest := 6
	for node := range document.Descendants() {
		node.Data = converterMarks.Replace(node.Data)
		for i := range node.Attr {
			node.Attr[i].Val = converterMarks.Replace(node.Attr[i].Val)
		}
		switch node.Type {
		case html.TextNode:
			texts = append(texts, node)
		case html.ElementNode:
			elements = append(elements, node)
			if len(texts) > 0 {
				textBefore[node] = texts[len(texts)-1].Data
			}
			if level := headingLevel(node.Data); level > 0 {
				highest = min(highest, level)
			}
		}
	}
	shift := max(0, headingBelowChallenge-highest)
	for _, node := range elements {
		switch level := headingLevel(node.Data); {
		case level > 0:
			node.Data = fmt.Sprintf("h%d", min(6, level+shift))
			node.DataAtom = atom.Lookup([]byte(node.Data))
		case node.DataAtom == atom.Img:
			preparePicture(node, picture)
		case node.DataAtom == atom.A:
			prepareLink(node, attribute(node, "href"))
		case slices.Contains([]string{"code", "kbd", "samp", "tt", "var"}, node.Data),
			node.DataAtom == atom.Pre && !isBlockHere(node):
			// Some pages take a backtick right after an address into its link.
			if node.Parent != nil && bareAddress.MatchString(textBefore[node]) {
				node.Parent.InsertBefore(&html.Node{Type: html.TextNode, Data: " "}, node)
			}
			flattenCode(node)
		case slices.Contains([]string{"b", "strong", "i", "em"}, node.Data) && node.Parent != nil:
			movePunctuationOut(node)
		case node.DataAtom == atom.Sup:
			// Without a mark, a power would read as another number.
			node.InsertBefore(&html.Node{Type: html.TextNode, Data: "^"}, node.FirstChild)
		}
		// A cell that spans many rows or columns is written out in each, and another class can end a code fence.
		node.Attr = slices.DeleteFunc(node.Attr, func(a html.Attribute) bool {
			return a.Key == "title" || a.Key == "colspan" || a.Key == "rowspan" || a.Key == "class" && !codeClass.MatchString(a.Val)
		})
	}
	for _, node := range texts {
		keepLiteral(node, hold)
	}
}

func headingLevel(name string) int {
	if len(name) == 2 && name[0] == 'h' && '1' <= name[1] && name[1] <= '6' {
		return int(name[1] - '0')
	}
	return 0
}

func attribute(node *html.Node, key string) string {
	for _, a := range node.Attr {
		if a.Key == key {
			return strings.TrimSpace(a.Val)
		}
	}
	return ""
}

// keepLiteral writes backticks, which the converter does not always escape, and text that looks like a character
// reference as references, so that they show as they are. It keeps the converter from escaping an address outside
// a link, which would break it. Code shows its text as it is.
func keepLiteral(node *html.Node, hold func(string) string) {
	linked := false
	for parent := node.Parent; parent != nil; parent = parent.Parent {
		if parent.DataAtom == atom.Pre {
			return
		}
		linked = linked || parent.DataAtom == atom.A
	}
	text := characterReference.ReplaceAllStringFunc(node.Data, func(reference string) string {
		return "&amp;" + reference[1:]
	})
	if !linked {
		text = plainAddress.ReplaceAllStringFunc(text, hold)
	}
	// Nor the start of a picture, whose end can be lines below.
	node.Data = strings.NewReplacer("`", "&#96;", "![", "!&#91;").Replace(text)
}

// movePunctuationOut takes punctuation at the ends of an emphasis out of it, where it would keep the mark from
// working next to a letter, as is usual in Chinese.
func movePunctuationOut(node *html.Node) {
	const punctuation = ".,:!?：，。！？；、（）「」『』"
	if first := node.FirstChild; first != nil && first.Type == html.TextNode {
		rest := strings.TrimLeft(first.Data, punctuation)
		before := first.Data[:len(first.Data)-len(rest)]
		node.Parent.InsertBefore(&html.Node{Type: html.TextNode, Data: before}, node)
		first.Data = rest
	}
	if last := node.LastChild; last != nil && last.Type == html.TextNode {
		rest := strings.TrimRight(last.Data, punctuation)
		node.Parent.InsertBefore(&html.Node{Type: html.TextNode, Data: last.Data[len(rest):]}, node.NextSibling)
		last.Data = rest
	}
}

// isBlockHere reports whether the converter can write a code block at the place of the node. Elsewhere, such as in a
// heading, a table cell or a link, its lines would leave the fence.
func isBlockHere(node *html.Node) bool {
	for parent := node.Parent; parent != nil && parent.DataAtom != atom.Body; parent = parent.Parent {
		if !slices.Contains([]atom.Atom{atom.Blockquote, atom.Ul, atom.Ol, atom.Li, atom.Div, atom.Details}, parent.DataAtom) {
			return false
		}
	}
	return true
}

// flattenCode leaves code one line of inline code, because a fence does not hold over an empty line. A pipe would end
// a table cell. Code in a pre element stays as it is.
func flattenCode(node *html.Node) {
	cell := false
	for parent := node.Parent; parent != nil; parent = parent.Parent {
		switch parent.DataAtom {
		case atom.Pre:
			return
		case atom.Td, atom.Th:
			cell = true
		}
	}
	var text strings.Builder
	for child := range node.Descendants() {
		switch {
		case child.Type == html.TextNode:
			text.WriteString(child.Data)
		case child.DataAtom == atom.Br:
			text.WriteByte(' ')
		}
	}
	line := strings.Join(strings.Fields(text.String()), " ")
	if cell {
		line = strings.ReplaceAll(line, "|", `\|`)
	}
	for node.FirstChild != nil {
		node.RemoveChild(node.FirstChild)
	}
	node.Data, node.DataAtom = "code", atom.Code
	node.AppendChild(&html.Node{Type: html.TextNode, Data: line})
}

// renderQuote writes a quote, with its mark also on the further lines of a code block. The converter keeps those
// lines apart until the end, so its own renderer of quotes does not mark them.
func renderQuote(ctx converter.Context, w converter.Writer, node *html.Node) converter.RenderStatus {
	var content bytes.Buffer
	ctx.RenderChildNodes(ctx, &content, node)
	text := strings.TrimSpace(content.String())
	if text != "" {
		newline := string(marker.BytesMarkerCodeBlockNewline)
		_, _ = w.WriteString("\n\n" + quoted(strings.ReplaceAll(text, newline, newline+"> ")) + "\n\n")
	}
	return converter.RenderSuccess
}

// preparePicture leaves a stored picture, and makes a link of any other one.
func preparePicture(node *html.Node, picture func(address string) (string, bool)) {
	// The converter leaves these characters in the text of a picture as they are.
	alt := strings.Join(strings.Fields(strings.NewReplacer(`\`, "", "`", "", "<", "", ">", "").Replace(attribute(node, "alt"))), " ")
	address := attribute(node, "src")
	if local, ok := picture(address); ok {
		node.Attr = []html.Attribute{{Key: "src", Val: local}, {Key: "alt", Val: alt}}
		return
	}
	if alt == "" {
		alt = "picture"
	}
	node.Data, node.DataAtom = "a", atom.A
	node.AppendChild(&html.Node{Type: html.TextNode, Data: alt})
	for parent := node.Parent; parent != nil; parent = parent.Parent {
		if parent.DataAtom == atom.A && attribute(parent, "href") != "" {
			address = ""
		}
	}
	prepareLink(node, address)
}

// prepareLink keeps a link to the web or to mail. Any other one stays as its text.
func prepareLink(node *html.Node, address string) {
	parsed, err := url.Parse(address)
	if address == "" || err != nil || !slices.Contains([]string{"", "http", "https", "mailto"}, parsed.Scheme) {
		node.Data, node.DataAtom, node.Attr = "span", atom.Span, nil
		return
	}
	node.Attr = []html.Attribute{{Key: "href", Val: addressMarks.Replace(address)}}
}
