package service

import (
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/store"
)

// A wrong match sends the agents of a challenge an announcement that is not about it.
func TestChallengesNamedInText(t *testing.T) {
	t.Parallel()
	var challenges []store.ChallengeKey
	for _, name := range []string{"Baby pwn", "Baby pwn 2", "login", "RSA", "登入", "A", "???", "C++", "Ünder", "Straße", "Say Baby pwn loud"} {
		challenges = append(challenges, store.ChallengeKey{ID: name, Name: name})
	}
	names := newChallengeNames(challenges)
	for text, want := range map[string][]string{
		"baby  PWN\n is back": {"Baby pwn"},
		// A name that ends inside a longer one, which the text then leaves.
		"Say Baby pwn later":              {"Baby pwn"},
		"Baby pwn 2 is back":              {"Baby pwn 2"},
		"Baby pwn 2 and Baby pwn":         {"Baby pwn", "Baby pwn 2"},
		"Baby pwn2":                       nil,
		"Use login, not Login or relogin": {"login"},
		"Login first":                     nil,
		"rsa_key and RSAs":                nil,
		"<b>rsa</b>":                      {"RSA"},
		"ＲＳＡ故障":                           {"RSA"},
		"請重新登入平台":                         {"登入"},
		"A ??? is not a name":             nil,
		"c++ was rebuilt":                 {"C++"},
		// The folded text must keep the positions of the text.
		"ÜNDER İ Ⱥ RSA login": {"RSA", "login", "Ünder"},
	} {
		if got := names.in(text); !slices.Equal(got, want) {
			t.Errorf("%q names %q, want %q", text, got, want)
		}
	}
}
