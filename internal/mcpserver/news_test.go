package mcpserver

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLostAnswerNotDelivered(t *testing.T) {
	for name, lost := range map[string]bool{"client there": false, "client gone": true} {
		ctx, leave := context.WithCancel(t.Context())
		defer leave()
		delivered := false
		handler := trackDelivery(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
			onDelivery(r.Context(), func() { delivered = true })
			if delivered {
				t.Errorf("%s: the answer counts as delivered before it goes out", name)
			}
			if lost {
				leave()
			}
		}))
		handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(ctx, http.MethodPost, "/mcp", nil))
		if delivered == lost {
			t.Errorf("%s: delivered is %t", name, delivered)
		}
	}
}
