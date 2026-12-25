package mcpserver

import (
	"context"
	"fmt"
	"net/http"
	"reflect"
	"sync"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const (
	maxNews      = 5
	maxNewsBytes = 1000
	readNewsHint = "call get_updates with this challenge and since %d"
)

// challengeNews goes with every result that is about one challenge.
type challengeNews struct {
	// FinishedState repeats in each result, while an event is shown once.
	FinishedState model.ChallengeState `json:"challenge_state,omitempty"`
	News          []eventContent       `json:"news,omitempty"`
	OmittedNews   *omittedEntries      `json:"omitted_news,omitempty"`
}

// receivedEvents is a range of events that a result brings the agent up to date with.
// It covers every challenge when challenge is empty.
type receivedEvents struct {
	challenge    string
	since, until int64
}

// eventReader is a result that has the events itself, so that it needs no news.
type eventReader interface{ received() receivedEvents }

// challengeResult is a result of a tool whose input does not name the challenge.
type challengeResult interface{ challengeID() string }

func challengeOf(input, result any) string {
	if about, ok := result.(challengeResult); ok {
		return about.challengeID()
	}
	if field := reflect.ValueOf(input).FieldByName("Challenge"); field.IsValid() {
		return field.String()
	}
	return ""
}

// newsFor also returns the events that the agent has once the result reaches it.
func (t tools) newsFor(
	ctx context.Context, actor service.Actor, input, result any,
) (shown challengeNews, received []receivedEvents) {
	reader, reads := result.(eventReader)
	if reads {
		received = append(received, reader.received())
	}
	challengeID := challengeOf(input, result)
	if challengeID == "" {
		return shown, received
	}
	news, err := t.service.ChallengeNews(ctx, actor, challengeID, maxNews)
	if err != nil {
		// The call itself succeeded, and a retry would repeat a write.
		if _, refused := service.RefusalOf(err); !refused && ctx.Err() == nil {
			log.Warn("mcpserver", "read news of challenge %s failed, %v", challengeID, err)
		}
		return shown, received
	}
	if news.State == model.StateSolved || news.State == model.StateClosed {
		shown.FinishedState = news.State
	}
	if reads {
		return shown, received
	}
	var until int64
	shown.News, until = firstNews(actor, news)
	if omitted := news.Total - len(shown.News); omitted > 0 {
		shown.OmittedNews = &omittedEntries{omitted, fmt.Sprintf(readNewsHint, until)}
	}
	return shown, append(received, receivedEvents{challengeID, news.Since, until})
}

// firstNews shows at least one event, if there is any, and returns the seq that they reach.
func firstNews(actor service.Actor, news model.ChallengeNews) (shown []eventContent, until int64) {
	left := allowance(maxNewsBytes)
	until = news.Since
	for _, e := range news.Events {
		content := newEventContent(actor, e)
		if !left.spend(sizeOf(content)) && len(shown) > 0 {
			break
		}
		shown, until = append(shown, content), e.Seq
	}
	if len(shown) == news.Total {
		until = news.Until
	}
	return shown, until
}

// delivery collects what the results of one HTTP request bring.
type delivery struct {
	mu       sync.Mutex
	arrivals []func()
}

type deliveryKey struct{}

func (d *delivery) add(arrival func()) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.arrivals = append(d.arrivals, arrival)
}

// onDelivery calls arrival after the answer went out, and never when the client is gone by then.
func onDelivery(ctx context.Context, arrival func()) {
	if d, ok := ctx.Value(deliveryKey{}).(*delivery); ok {
		d.add(arrival)
	}
}

func trackDelivery(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		d := &delivery{}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), deliveryKey{}, d)))
		if r.Context().Err() != nil {
			return
		}
		d.mu.Lock()
		defer d.mu.Unlock()
		for _, arrival := range d.arrivals {
			arrival()
		}
	})
}
