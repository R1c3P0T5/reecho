package web

import (
	"embed"
	"io/fs"
)

//go:embed all:build
var build embed.FS

// Files returns the built frontend. It holds no files when the frontend was not built.
func Files() fs.FS {
	files, err := fs.Sub(build, "build/dist")
	if err != nil {
		panic(err)
	}
	return files
}
