package httpapi

import (
	"compress/gzip"
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/R1c3P0T5/reecho/internal/log"
)

func mountWeb(router chi.Router, files fs.FS) {
	if !isFile(files, "index.html") {
		log.Warn("web", "frontend not built, pages answer 503")
		router.NotFound(frontendNotBuilt)
		return
	}
	compress := middleware.Compress(gzip.DefaultCompression)
	router.NotFound(compress(serveWeb(files)).ServeHTTP)
}

func frontendNotBuilt(w http.ResponseWriter, _ *http.Request) {
	http.Error(w, "The frontend is not part of this build. See the README to build it.", http.StatusServiceUnavailable)
}

func serveWeb(files fs.FS) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.NotFound(w, r)
			return
		}
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if !isFile(files, name) {
			if path.Ext(name) != "" {
				http.NotFound(w, r)
				return
			}
			name = "index.html"
		}
		w.Header().Set("Cache-Control", cacheControl(name))
		http.ServeFileFS(w, r, files, name) //nolint:gosec // isFile accepts only paths inside files
	}
}

func cacheControl(name string) string {
	if strings.HasPrefix(name, "assets/") {
		return "public, max-age=31536000, immutable"
	}
	return "no-cache"
}

func isFile(files fs.FS, name string) bool {
	info, err := fs.Stat(files, name)
	return err == nil && info.Mode().IsRegular()
}
