// Package ctfdtest serves a made-up CTFd that answers the way CTFd 3.8 does.
package ctfdtest

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
)

const (
	Token       = "ctfd_made_up_token" //nolint:gosec // made up
	Session     = "made-up-session.made-up-signature"
	AccountName = "reecho-reader"
)

// Refusal is the page that CTFd and proxies in front of it answer errors with.
const Refusal = "<!DOCTYPE html><html><body><h1>Forbidden</h1></body></html>"

type Challenge struct {
	ID          int64
	Name        string
	Category    string
	Value       int64
	Description string
	Connection  string
	Solved      bool
	// Locked lists the challenge as CTFd does before its prerequisites are solved.
	Locked bool
	Files  []string
	Hints  []Hint
}

type Hint struct {
	ID       int64
	Title    string
	Cost     int64
	Content  string
	Unlocked bool
}

type Server struct {
	*httptest.Server

	mu         sync.Mutex
	challenges []Challenge
	pageSize   int
	override   func(http.ResponseWriter, *http.Request) bool
	opened     map[int64]int
	requests   int
	writes     []string
}

func NewServer(challenges ...Challenge) *Server {
	s := &Server{challenges: challenges, opened: map[int64]int{}}
	s.Server = httptest.NewServer(http.HandlerFunc(s.serve))
	return s
}

func (s *Server) SetChallenges(challenges ...Challenge) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.challenges = challenges
}

// Paginate makes the list answer in pages of the given size.
func (s *Server) Paginate(size int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.pageSize = size
}

// Override lets the handler answer first. CTFd answers the requests for which it returns false.
func (s *Server) Override(handler func(http.ResponseWriter, *http.Request) bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.override = handler
}

// Opened counts how often the detail of a challenge was read, which CTFd records for the account.
func (s *Server) Opened(id int64) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.opened[id]
}

func (s *Server) Requests() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.requests
}

// Writes lists the requests that would change CTFd.
func (s *Server) Writes() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return append([]string{}, s.writes...)
}

func (s *Server) serve(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.requests++
	if r.Method != http.MethodGet {
		s.writes = append(s.writes, r.Method+" "+r.URL.Path)
	}
	if s.override != nil && s.override(w, r) {
		return
	}

	isJSON := r.Header.Get("Content-Type") == "application/json"
	authorization := r.Header.Get("Authorization")
	if authorization != "" && isJSON && authorization != "Token "+Token {
		refuse(w, http.StatusUnauthorized)
		return
	}
	cookie, _ := r.Cookie("session")
	loggedIn := authorization != "" && isJSON || cookie != nil && cookie.Value == Session
	if !loggedIn {
		refuse(w, http.StatusForbidden)
		return
	}

	// CTFd can be served below a path.
	_, path, _ := strings.Cut(r.URL.Path, "/api/v1")
	switch {
	case r.Method != http.MethodGet:
		refuse(w, http.StatusForbidden)
	case path == "/users/me":
		succeed(w, map[string]any{"id": 7, "name": AccountName, "score": 0}, nil)
	case path == "/challenges":
		s.list(w, r)
	case strings.HasPrefix(path, "/challenges/"):
		s.detail(w, strings.TrimPrefix(path, "/challenges/"))
	default:
		refuse(w, http.StatusNotFound)
	}
}

func (s *Server) list(w http.ResponseWriter, r *http.Request) {
	listed := []map[string]any{}
	for _, c := range s.challenges {
		item := map[string]any{
			"id": c.ID, "type": "standard", "name": c.Name, "value": c.Value, "position": 0, "solves": 3,
			"solved_by_me": c.Solved, "category": c.Category, "tags": []any{},
			"template": "/plugins/challenges/assets/view.html", "script": "/plugins/challenges/assets/view.js",
		}
		if c.Locked {
			item = map[string]any{
				"id": c.ID, "type": "hidden", "name": "???", "value": 0, "solves": nil,
				"solved_by_me": false, "category": "???", "tags": []any{}, "template": "", "script": "",
			}
		}
		listed = append(listed, item)
	}
	if s.pageSize == 0 {
		succeed(w, listed, nil)
		return
	}

	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	page = max(page, 1)
	pages := (len(listed) + s.pageSize - 1) / s.pageSize
	pagination := map[string]any{"page": page, "next": nil, "prev": nil, "pages": pages, "per_page": s.pageSize, "total": len(listed)}
	if page < pages {
		pagination["next"] = page + 1
	}
	first := min((page-1)*s.pageSize, len(listed))
	succeed(w, listed[first:min(first+s.pageSize, len(listed))], map[string]any{"pagination": pagination})
}

func (s *Server) detail(w http.ResponseWriter, id string) {
	for _, c := range s.challenges {
		if strconv.FormatInt(c.ID, 10) != id {
			continue
		}
		if c.Locked {
			refuse(w, http.StatusForbidden)
			return
		}
		s.opened[c.ID]++
		hints := []map[string]any{}
		for _, h := range c.Hints {
			hint := map[string]any{"id": h.ID, "cost": h.Cost, "title": h.Title}
			if h.Unlocked {
				hint["content"] = h.Content
			}
			hints = append(hints, hint)
		}
		files := []string{}
		for _, file := range c.Files {
			// The token differs on every read.
			files = append(files, file+"?token=made-up-"+strconv.Itoa(s.opened[c.ID]))
		}
		succeed(w, map[string]any{
			"id": c.ID, "name": c.Name, "value": c.Value, "description": c.Description, "attribution": nil,
			"connection_info": nullIfEmpty(c.Connection), "next_id": nil, "category": c.Category, "state": "visible",
			"max_attempts": 0, "type": "standard", "solves": 3, "solved_by_me": c.Solved, "attempts": 0,
			"files": files, "tags": []any{}, "hints": hints, "view": "<div>" + c.Name + "</div>",
		}, nil)
		return
	}
	refuse(w, http.StatusNotFound)
}

func nullIfEmpty(text string) any {
	if text == "" {
		return nil
	}
	return text
}

func succeed(w http.ResponseWriter, data, meta any) {
	answer := map[string]any{"success": true, "data": data}
	if meta != nil {
		answer["meta"] = meta
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(answer)
}

func refuse(w http.ResponseWriter, status int) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	_, _ = w.Write([]byte(Refusal))
}
