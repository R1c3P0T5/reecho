package service

import (
	"errors"
	"path/filepath"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const secondPassword = "second correct horse"

// openServiceWithReadyAdmin has an administrator who changed the first password.
func openServiceWithReadyAdmin(t *testing.T, path string) (s *Service, admin Actor, token string) {
	t.Helper()
	s = openService(t, path)
	if _, err := s.CreateFirstUser(t.Context(), "admin", firstPassword); err != nil {
		t.Fatal(err)
	}
	admin, token = logInAs(t, s, "admin", firstPassword)
	if err := s.ChangePassword(t.Context(), admin, firstPassword, secondPassword); err != nil {
		t.Fatal(err)
	}
	return s, authenticate(t, s, token), token
}

func TestLoginFollowsNewName(t *testing.T) {
	t.Parallel()
	s, admin, token := openServiceWithReadyAdmin(t, filepath.Join(t.TempDir(), "reecho.db"))
	for _, name := range []string{"ADMIN", "renamed"} {
		account, err := s.ChangeName(t.Context(), admin, name, secondPassword)
		if err != nil {
			t.Fatal(err)
		}
		if account.Name != name {
			t.Errorf("the change to %s answered %s", name, account.Name)
		}
	}
	if got := authenticate(t, s, token).user.Name; got != "renamed" {
		t.Errorf("the session belongs to %q after the change", got)
	}
	if _, _, err := s.LogIn(t.Context(), Actor{}, "admin", secondPassword); !errors.Is(err, ErrWrongCredentials) {
		t.Errorf("a login with the old name got %v", err)
	}
	logInAs(t, s, "renamed", secondPassword)
	// Fails while the old name is in use.
	addUser(t, s, "admin")
}

func TestRefusedNameHidesPassword(t *testing.T) {
	t.Parallel()
	s, admin, _ := openServiceWithReadyAdmin(t, filepath.Join(t.TempDir(), "reecho.db"))
	addUser(t, s, "other")
	for name, want := range map[string]error{"OTHER": ErrNameTaken, "two words": ErrInvalidName, "..": ErrInvalidName, "admin": nil} {
		for _, password := range []string{secondPassword, "wrong"} {
			if _, err := s.ChangeName(t.Context(), admin, name, password); !errors.Is(err, want) {
				t.Errorf("name %q with password %q got %v, want %v", name, password, err, want)
			}
		}
	}
}

func TestRenameDuringLogin(t *testing.T) {
	t.Parallel()
	s, admin, _ := openServiceWithReadyAdmin(t, filepath.Join(t.TempDir(), "reecho.db"))
	_, checkedHash, err := s.checkCredentials(t.Context(), "admin", secondPassword)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.ChangeName(t.Context(), admin, "renamed", secondPassword); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.completeLogIn(t.Context(), Actor{}, "admin", checkedHash); !errors.Is(err, ErrWrongCredentials) {
		t.Errorf("a login whose name changed after the password check got %v", err)
	}
}

func TestRepeatedRenameLeavesOneEvent(t *testing.T) {
	t.Parallel()
	s, admin, _ := openServiceWithReadyAdmin(t, filepath.Join(t.TempDir(), "reecho.db"))
	// Both requests were authenticated before the first change.
	for range 2 {
		account, err := s.ChangeName(t.Context(), admin, "renamed", secondPassword)
		if err != nil {
			t.Fatal(err)
		}
		if account.Name != "renamed" {
			t.Errorf("the change answered %s", account.Name)
		}
	}
	if got := len(systemEvents(t, s, model.EventNameChanged)); got != 1 {
		t.Errorf("one change left %d events", got)
	}
}
