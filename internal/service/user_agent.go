package service

import "strings"

// product is a name for people and the text in a User-Agent that stands for it.
type product struct{ token, name string }

// A browser also names those that it is compatible with, so the order counts.
var browsers = []product{
	{"Edg/", "Edge"},
	{"EdgA/", "Edge"},
	{"EdgiOS/", "Edge"},
	{"OPR/", "Opera"},
	{"SamsungBrowser/", "Samsung Internet"},
	{"Firefox/", "Firefox"},
	{"FxiOS/", "Firefox"},
	{"Chrome/", "Chrome"},
	{"CriOS/", "Chrome"},
	{"Safari/", "Safari"},
}

// iOS says that it is like Mac OS X, and Android and ChromeOS build on Linux.
var systems = []product{
	{"iPhone", "iOS"},
	{"iPad", "iPadOS"},
	{"Android", "Android"},
	{"CrOS", "ChromeOS"},
	{"Windows", "Windows"},
	{"Mac OS X", "macOS"},
	{"Linux", "Linux"},
}

// productIn returns a name of the list or nothing, so no text of the client is kept.
func productIn(userAgent string, products []product) string {
	for _, p := range products {
		if strings.Contains(userAgent, p.token) {
			return p.name
		}
	}
	return ""
}
