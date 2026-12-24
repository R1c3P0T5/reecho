package serverkey

import (
	"bytes"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"
)

func TestCreateKeepsExistingKey(t *testing.T) {
	path := filepath.Join(t.TempDir(), "server.key")
	first, err := Create(path)
	if err != nil {
		t.Fatal(err)
	}
	sealed := first.Seal("made-up token", "competition")
	if _, err := Create(path); !errors.Is(err, fs.ErrExist) {
		t.Errorf("a second key got %v", err)
	}

	loaded, err := Load(path)
	if err != nil {
		t.Fatal(err)
	}
	if secret, err := loaded.Open(sealed, "competition"); err != nil || secret != "made-up token" {
		t.Errorf("the key on disk opened %q, %v", secret, err)
	}
	if info, err := os.Stat(path); err != nil || info.Mode().Perm() != 0o600 {
		t.Errorf("the key file has mode %v, %v", info.Mode().Perm(), err)
	}
	if leftovers, _ := filepath.Glob(filepath.Join(filepath.Dir(path), ".server-key-*")); len(leftovers) > 0 {
		t.Errorf("temporary files %v are left", leftovers)
	}
}

func TestSealedSecretOpensOnlyAsSealed(t *testing.T) {
	directory := t.TempDir()
	key, err := Create(filepath.Join(directory, "server.key"))
	if err != nil {
		t.Fatal(err)
	}
	other, err := Create(filepath.Join(directory, "other.key"))
	if err != nil {
		t.Fatal(err)
	}
	sealed := key.Seal("made-up token", "competition")
	if bytes.Contains(sealed, []byte("made-up token")) {
		t.Error("the sealed secret holds the secret in the clear")
	}
	if bytes.Equal(sealed, key.Seal("made-up token", "competition")) {
		t.Error("sealing twice gave the same bytes")
	}

	changed := bytes.Clone(sealed)
	changed[len(changed)-1] ^= 1
	for name, open := range map[string]func() (string, error){
		"another key":   func() (string, error) { return other.Open(sealed, "competition") },
		"another owner": func() (string, error) { return key.Open(sealed, "other competition") },
		"changed bytes": func() (string, error) { return key.Open(changed, "competition") },
		"no bytes":      func() (string, error) { return key.Open(nil, "competition") },
	} {
		if secret, err := open(); !errors.Is(err, ErrWrongKey) {
			t.Errorf("%s opened %q, %v", name, secret, err)
		}
	}
}
