package ctfd

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"time"
)

// Solve is a challenge that the team of the account has solved, or the account itself in user mode.
type Solve struct {
	ChallengeID string
	// AccountID and Account are those of the user who submitted the accepted flag. The name is cut like a line.
	AccountID string
	Account   string
	// At is nil when CTFd gives no time that can be read.
	At *time.Time
}

// Solves returns those that CTFd lists, which a freeze of the scoreboard does not shorten.
func (c *Client) Solves(ctx context.Context, source Source) ([]Solve, error) {
	r := c.read(source)
	var listed []struct {
		ChallengeID int64 `json:"challenge_id"`
		User        *struct {
			ID   int64  `json:"id"`
			Name string `json:"name"`
		} `json:"user"`
		Date string `json:"date"`
	}
	_, err := r.get(ctx, "/teams/me/solves", &listed)
	// CTFd has no teams in user mode, and answers 404.
	if failure, ok := errors.AsType[*Error](err); ok && failure.Status == http.StatusNotFound {
		_, err = r.get(ctx, "/users/me/solves", &listed)
	}
	if err != nil {
		return nil, err
	}
	solves := []Solve{}
	for _, l := range listed {
		if l.User == nil || l.User.ID <= 0 {
			continue
		}
		solve := Solve{
			ChallengeID: strconv.FormatInt(l.ChallengeID, 10), AccountID: strconv.FormatInt(l.User.ID, 10), Account: cut(l.User.Name, maxLineBytes),
		}
		if at, err := time.Parse(time.RFC3339, l.Date); err == nil {
			solve.At = &at
		}
		solves = append(solves, solve)
	}
	return solves, nil
}
