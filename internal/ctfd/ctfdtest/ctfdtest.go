// Package ctfdtest serves a made-up CTFd that answers the way CTFd 3.8 does.
package ctfdtest

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	Token       = "ctfd_made_up_token" //nolint:gosec // made up
	Session     = "made-up-session.made-up-signature"
	AccountName = "reecho-reader"
	FileToken   = "made-up-file-token-" //nolint:gosec // made up
)

// Refusal is the page that CTFd and proxies in front of it answer errors with.
const Refusal = "<!DOCTYPE html><html><body><h1>Forbidden</h1></body></html>"

type Challenge struct {
	ID          int64
	Name        string
	Category    string
	Author      string
	Value       int64
	Description string
	Connection  string
	Solved      bool
	// Locked lists the challenge as CTFd does before its prerequisites are solved.
	Locked bool
	// Previewed lists a locked challenge with its name, category and value.
	Previewed bool
	Files     []string
	Hints     []Hint
}

// Solve is who CTFd says submitted the accepted flag of a challenge.
type Solve struct {
	ChallengeID int64
	UserID      int64
	User        string
	At          time.Time
}

// Announcement is a notification of CTFd. One with a user or a team is for them alone, yet CTFd shows it to all.
type Announcement struct {
	ID             int64
	Title, Content string
	At             time.Time
	UserID, TeamID int64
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

	mu            sync.Mutex
	challenges    []Challenge
	announcements []Announcement
	teamless      bool
	userMode      bool
	solves        []Solve
	hasEnded      bool
	pageSize      int
	override      func(http.ResponseWriter, *http.Request) bool
	files         map[string]http.Handler
	opened        map[int64]int
	requests      int
	writes        []string
}

func NewServer(challenges ...Challenge) *Server {
	s := &Server{challenges: challenges, files: map[string]http.Handler{}, opened: map[int64]int{}}
	s.Server = httptest.NewServer(http.HandlerFunc(s.serve))
	return s
}

func (s *Server) SetChallenges(challenges ...Challenge) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.challenges = challenges
}

func (s *Server) SetAnnouncements(announcements ...Announcement) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.announcements = announcements
}

// LeaveTeam takes the account out of its team, without which CTFd shows it no challenge.
func (s *Server) LeaveTeam() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.teamless = true
}

// End makes the details hold the content of every hint, unlocked or not.
func (s *Server) End() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.hasEnded = true
}

// SetSolves sets what CTFd lists as the solves of the own team, or of the account in user mode.
func (s *Server) SetSolves(solves ...Solve) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.solves = solves
}

// UseUserMode makes CTFd count solves for each account, and have no teams.
func (s *Server) UseUserMode() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.userMode = true
}

// SetFile makes the content of a file differ from its path.
func (s *Server) SetFile(path, content string) {
	s.ServeFile(path, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { serveFile(w, r, content) }))
}

// ServeFile lets the handler answer the downloads of a file that CTFd would hand out.
func (s *Server) ServeFile(path string, handler http.Handler) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.files[path] = handler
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
	if file := s.answer(w, r); file != nil {
		file.ServeHTTP(w, r)
	}
}

// answer returns the handler of a file, which must not hold the lock while it sends.
func (s *Server) answer(w http.ResponseWriter, r *http.Request) (file http.Handler) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.requests++
	if r.Method != http.MethodGet {
		s.writes = append(s.writes, r.Method+" "+r.URL.Path)
	}
	if s.override != nil && s.override(w, r) {
		return nil
	}

	isJSON := r.Header.Get("Content-Type") == "application/json"
	authorization := r.Header.Get("Authorization")
	if authorization != "" && isJSON && authorization != "Token "+Token {
		refuse(w, http.StatusUnauthorized)
		return nil
	}
	cookie, _ := r.Cookie("session")
	loggedIn := authorization != "" && isJSON || cookie != nil && cookie.Value == Session
	// CTFd can be served below a path.
	if s.lists(r.URL.Path) && (loggedIn || strings.HasPrefix(r.URL.Query().Get("token"), FileToken)) {
		if file = s.files[r.URL.Path]; file == nil {
			file = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { serveFile(w, r, r.URL.Path) })
		}
		return file
	}
	if !loggedIn {
		refuse(w, http.StatusForbidden)
		return nil
	}

	_, path, _ := strings.Cut(r.URL.Path, "/api/v1")
	switch {
	case r.Method != http.MethodGet:
		refuse(w, http.StatusForbidden)
	case path == "/users/me":
		account := map[string]any{"id": 7, "name": AccountName, "team_id": 3, "score": 0}
		if s.teamless || s.userMode {
			account["team_id"] = nil
		}
		succeed(w, account, nil)
	case path == "/teams/me/solves" && s.userMode:
		refuse(w, http.StatusNotFound)
	case path == "/teams/me/solves" && !s.teamless, path == "/users/me/solves":
		s.listSolves(w)
	case path == "/notifications":
		s.listAnnouncements(w)
	case s.teamless && (strings.HasPrefix(path, "/teams/me") || strings.HasPrefix(path, "/challenges")):
		refuse(w, http.StatusForbidden)
	case path == "/challenges":
		s.list(w, r)
	case strings.HasPrefix(path, "/challenges/"):
		s.detail(w, strings.TrimPrefix(path, "/challenges/"))
	default:
		refuse(w, http.StatusNotFound)
	}
	return nil
}

func (s *Server) listSolves(w http.ResponseWriter) {
	listed := []map[string]any{}
	for _, solve := range s.solves {
		listed = append(listed, map[string]any{
			"challenge_id": solve.ChallengeID, "type": "correct",
			"user": map[string]any{"id": solve.UserID, "name": solve.User}, "team": nil,
			"date": solve.At.UTC().Format(time.RFC3339),
		})
	}
	succeed(w, listed, map[string]any{"count": len(listed)})
}

func (s *Server) listAnnouncements(w http.ResponseWriter) {
	listed := []map[string]any{}
	for _, a := range s.announcements {
		listed = append(listed, map[string]any{
			"id": a.ID, "title": a.Title, "content": a.Content, "html": "<p>" + a.Content + "</p>",
			// CTFd keeps UTC without a zone, and writes the zone out.
			"date":    a.At.UTC().Format("2006-01-02T15:04:05.999999") + "+00:00",
			"user_id": nullIfZero(a.UserID), "user": nullIfZero(a.UserID), "team_id": nullIfZero(a.TeamID), "team": nullIfZero(a.TeamID),
		})
	}
	succeed(w, listed, nil)
}

func nullIfZero(id int64) any {
	if id == 0 {
		return nil
	}
	return id
}

func (s *Server) lists(path string) bool {
	return slices.ContainsFunc(s.challenges, func(c Challenge) bool { return slices.Contains(c.Files, path) })
}

// serveFile answers the way Flask does, also to a conditional request.
func serveFile(w http.ResponseWriter, r *http.Request, content string) {
	w.Header().Set("Content-Disposition", "attachment")
	w.Header().Set("ETag", fmt.Sprintf(`"%x"`, sha256.Sum256([]byte(content))))
	http.ServeContent(w, r, "", time.Time{}, strings.NewReader(content))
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
			if c.Previewed {
				item["name"], item["value"], item["category"] = c.Name, c.Value, c.Category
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
			if h.Unlocked || s.hasEnded {
				hint["content"] = h.Content
			}
			hints = append(hints, hint)
		}
		files := []string{}
		for _, file := range c.Files {
			// The token differs on every read.
			files = append(files, file+"?token="+FileToken+strconv.Itoa(s.opened[c.ID]))
		}
		succeed(w, map[string]any{
			"id": c.ID, "name": c.Name, "value": c.Value, "description": c.Description, "attribution": nullIfEmpty(c.Author),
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
