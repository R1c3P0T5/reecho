package service

import (
	"slices"
	"testing"
)

// An address that the search misses stays a link for ever.
func TestPicturesOfOrganizerText(t *testing.T) {
	t.Parallel()
	got := pictureAddresses("![a [b]](/one.png \"t\") ![two][Ref] ![ref][] ![](<a b.png>)\n\n[ref]: three.png\n"+
		"<IMG alt=x SRC='https://x.test/four?a=1&amp;b=2'> [link](/no.png) ![](data:image/png;base64,AA)", "![](/one.png)",
		"![a\\]b](/five.png) <img alt=\"a > b\" src=/six.png> <img src=\"/seven?a=1&region=us&copy=2\">")
	want := []string{"/one.png", "three.png", "a b.png", "https://x.test/four?a=1&b=2", "/five.png", "/six.png", "/seven?a=1&region=us&copy=2"}
	if !slices.Equal(got, want) {
		t.Errorf("found %q, want %q", got, want)
	}
}
