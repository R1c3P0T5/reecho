package service

import (
	"context"
	"errors"
	"io/fs"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/serverkey"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrServerKeyMissing = errors.New("the server has lost its key and stores no credential until its administrator restores it")

// openServerKey returns nil when the key is lost: a new key would open no credential that the lost one sealed.
func openServerKey(ctx context.Context, db *store.Store, path string) (*serverkey.Key, error) {
	key, err := serverkey.Load(path)
	if !errors.Is(err, fs.ErrNotExist) {
		return key, err
	}
	var sealed int
	err = db.Read(ctx, func(tx *store.Tx) (err error) {
		sealed, err = tx.CountCTFdSources()
		return err
	})
	if err != nil {
		return nil, err
	}
	if sealed > 0 {
		log.Error("serverkey", "load %s failed, the file is missing and %d CTFd credentials are sealed with it: "+
			"restore the file, or remove these CTFd connections and restart", path, sealed)
		return nil, nil
	}

	key, err = serverkey.Create(path)
	if errors.Is(err, fs.ErrExist) {
		return serverkey.Load(path)
	}
	if err == nil {
		log.OK("serverkey", "created %s", path)
	}
	return key, err
}
