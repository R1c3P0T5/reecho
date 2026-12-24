// Package serverkey seals the secrets that the database keeps for other services.
package serverkey

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
	"os"
	"path/filepath"
)

const keyBytes = 32

var ErrWrongKey = errors.New("the server key does not open this secret")

// Key is AES-256-GCM with a random nonce in front of each sealed secret.
type Key struct {
	aead cipher.AEAD
}

// Load fails with fs.ErrNotExist when the file is missing.
func Load(path string) (*Key, error) {
	secret, err := os.ReadFile(path) //nolint:gosec // the operator chooses the path
	if err != nil {
		return nil, err
	}
	if len(secret) != keyBytes {
		return nil, fmt.Errorf("server key %s has %d bytes, want %d", path, len(secret), keyBytes)
	}
	if err := os.Chmod(path, 0o600); err != nil {
		return nil, err
	}
	return newKey(secret)
}

// Create writes a new key and fails with fs.ErrExist when the file exists.
func Create(path string) (*Key, error) {
	secret := make([]byte, keyBytes)
	_, _ = rand.Read(secret)

	temporary, err := os.CreateTemp(filepath.Dir(path), ".server-key-*")
	if err != nil {
		return nil, err
	}
	defer func() { _ = os.Remove(temporary.Name()) }()
	if _, err := temporary.Write(secret); err != nil {
		return nil, errors.Join(err, temporary.Close())
	}
	if err := errors.Join(temporary.Sync(), temporary.Close()); err != nil {
		return nil, err
	}
	// Unlike a rename, a link never replaces the key of another process.
	if err := os.Link(temporary.Name(), path); err != nil {
		return nil, err
	}
	return newKey(secret)
}

func newKey(secret []byte) (*Key, error) {
	block, err := aes.NewCipher(secret)
	if err != nil {
		return nil, err
	}
	aead, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, err
	}
	return &Key{aead}, nil
}

// Seal binds the secret to its owner, so that it opens only for the same owner.
func (k *Key) Seal(secret, owner string) []byte {
	return k.aead.Seal(nil, nil, []byte(secret), []byte(owner)) //nolint:gosec // the AEAD makes its own nonce
}

func (k *Key) Open(sealed []byte, owner string) (string, error) {
	secret, err := k.aead.Open(nil, nil, sealed, []byte(owner))
	if err != nil {
		return "", ErrWrongKey
	}
	return string(secret), nil
}
