package store

import (
	"encoding/json"
	"errors"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type NewNotification struct {
	UserID, TeamID string
	Seq            int64
	// ReplaceKey names the unread notification that this one replaces. It is empty for one that stays.
	ReplaceKey string
}

// AddNotification does nothing for a user who is not in the team.
func (t *Tx) AddNotification(n NewNotification) error {
	var number int64
	err := t.row(`UPDATE users SET last_notification = last_notification + 1
		WHERE id = ?1 AND EXISTS (SELECT 1 FROM memberships WHERE team_id = ?2 AND user_id = ?1
			AND team_id IN `+liveTeams+`)
		RETURNING last_notification`, n.UserID, n.TeamID).Scan(&number)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	err = t.exec("DELETE FROM notifications WHERE user_id = ? AND replace_key = ? AND read_at IS NULL", n.UserID, n.ReplaceKey)
	if err != nil {
		return err
	}
	return t.exec("INSERT INTO notifications (user_id, number, team_id, seq, replace_key) VALUES (?, ?, ?, ?, nullif(?, ''))",
		n.UserID, number, n.TeamID, n.Seq, n.ReplaceKey)
}

// TrimNotifications keeps the newest of the user in the team.
func (t *Tx) TrimNotifications(teamID, userID string, kept int) error {
	// Within a team, the numbers grow with the seq.
	return t.exec(`DELETE FROM notifications WHERE team_id = ?1 AND user_id = ?2 AND seq <= (
		SELECT seq FROM notifications WHERE team_id = ?1 AND user_id = ?2 ORDER BY seq DESC LIMIT 1 OFFSET ?3)`,
		teamID, userID, kept)
}

// noteOfEvent finds the judgment or verdict that an event recorded by what both rows hold, the time included.
const noteOfEvent = `nullif(CASE e.type
	WHEN 'challenge_moved' THEN e.data ->> 'note'
	WHEN 'flag_judged' THEN (SELECT note FROM flag_judgments WHERE flag_id = e.data ->> 'flag'
		AND status = e.data ->> 'to' AND user_id = e.user_id AND at = e.at ORDER BY number DESC LIMIT 1)
	WHEN 'finding_judged' THEN (SELECT note FROM finding_verdicts
		WHERE challenge_id = e.challenge_id AND finding = e.data ->> 'finding'
		AND status = e.data ->> 'to' AND user_id = e.user_id AND agent_id IS e.agent_id AND at = e.at
		ORDER BY version DESC LIMIT 1)
	END, '')`

// isMentionInNote is a state change whose note names the user of the notification.
const isMentionInNote = `(e.type = 'challenge_moved'
	AND EXISTS (SELECT 1 FROM json_each(e.data, '$.mentioned') WHERE value = n.user_id))`

var notificationConditions = map[model.NotificationFilter]string{
	model.FilterUnread:   "AND n.read_at IS NULL ",
	model.FilterMentions: "AND (e.type = 'commented' OR " + isMentionInNote + ") ",
}

// NotificationsBefore returns the whole comment or state note of a mention as its excerpt, and no note for it.
func (t *Tx) NotificationsBefore(
	userID string, filter model.NotificationFilter, number int64, limit int,
) ([]model.Notification, error) {
	return list(t, scanNotification, "SELECT "+eventColumns+`, n.number, n.read_at IS NOT NULL,
			t.id, t.handle, t.name, c.id, c.handle, c.name, h.id IS NULL,
			coalesce(h.name, (SELECT data ->> 'name' FROM events
				WHERE challenge_id = e.challenge_id AND type = 'challenge_deleted' ORDER BY seq DESC LIMIT 1), ''),
			CASE WHEN `+isMentionInNote+` THEN e.data ->> 'note' ELSE k.text END,
			CASE WHEN NOT `+isMentionInNote+` THEN `+noteOfEvent+` END`+fromEvents+`
		JOIN notifications n ON n.team_id = e.team_id AND n.seq = e.seq
		JOIN teams t ON t.id = e.team_id
		LEFT JOIN competitions c ON c.id = e.competition_id
		LEFT JOIN challenges h ON h.id = e.challenge_id
		LEFT JOIN comments k ON e.type = 'commented' AND k.id = e.data ->> 'comment'
		WHERE n.user_id = ? AND n.number < ? AND t.deleted_at IS NULL `+ofLiveCompetition+notificationConditions[filter]+`
		ORDER BY n.number DESC LIMIT ?`, userID, number, limit)
}

func scanNotification(row scanner, n *model.Notification) error {
	var competitionID, competitionHandle, competitionName *string
	var challenge model.ChallengeOfNotification
	err := scanEventAnd(row, &n.Event, &n.Number, &n.Read, &n.Team.ID, &n.Team.Handle, &n.Team.Name,
		&competitionID, &competitionHandle, &competitionName, &challenge.Deleted, &challenge.Name, &n.Excerpt, &n.Note)
	if competitionID != nil {
		n.Competition = &model.CompetitionName{ID: *competitionID, Handle: *competitionHandle, Name: *competitionName}
	}
	// An announcement can be about several challenges, and has one notification.
	if n.Event.ChallengeID != nil && n.Event.Type != model.EventAnnouncementAdded {
		challenge.ID = *n.Event.ChallengeID
		n.Challenge = &challenge
	}
	return err
}

// NotificationNumbers returns the notifications of the user for events of the team after the seq, by the seq of the event.
func (t *Tx) NotificationNumbers(userID, teamID string, seq int64) (map[int64]int64, error) {
	numbers := map[int64]int64{}
	_, err := list(t, func(row scanner, _ *struct{}) error {
		var eventSeq, number int64
		err := row.Scan(&eventSeq, &number)
		numbers[eventSeq] = number
		return err
	}, "SELECT seq, number FROM notifications WHERE team_id = ? AND user_id = ? AND seq > ?", teamID, userID, seq)
	return numbers, err
}

// isReadableNotification leaves out those that lead to a deleted team or competition.
const isReadableNotification = "team_id IN " + liveTeams + " AND EXISTS (SELECT 1 FROM events e " +
	"WHERE e.team_id = notifications.team_id AND e.seq = notifications.seq " + ofLiveCompetition + ")"

func (t *Tx) CountUnreadNotifications(userID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM notifications WHERE user_id = ? AND read_at IS NULL AND "+isReadableNotification, userID).Scan(&count)
	return count, err
}

func (t *Tx) ReadNotification(userID string, number int64) error {
	return t.execOne("UPDATE notifications SET read_at = coalesce(read_at, ?) WHERE user_id = ? AND number = ? AND "+isReadableNotification,
		t.now.Unix(), userID, number)
}

func (t *Tx) ReadNotificationsUpTo(userID string, number int64) error {
	return t.exec("UPDATE notifications SET read_at = ? WHERE user_id = ? AND number <= ? AND read_at IS NULL AND "+isReadableNotification,
		t.now.Unix(), userID, number)
}

func (t *Tx) ReadChallengeNotificationsUpTo(userID, challengeID string, number int64) error {
	return t.exec(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND number <= ? AND read_at IS NULL AND `+
		isReadableNotification+` AND EXISTS (SELECT 1 FROM events e WHERE e.team_id = notifications.team_id
			AND e.seq = notifications.seq AND e.challenge_id = ? AND e.type <> ?)`,
		t.now.Unix(), userID, number, challengeID, model.EventAnnouncementAdded)
}

// Participants returns who has claimed, written or saved something on each challenge, also through a client.
// Some may have left the team.
func (t *Tx) Participants(challengeIDs []string) (map[string][]string, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	var queries []string
	for _, table := range []string{"claims", "findings", "comments", "flags"} {
		queries = append(queries, "SELECT challenge_id, user_id FROM "+table+
			" WHERE challenge_id IN (SELECT value FROM json_each(?1))")
	}
	participants := map[string][]string{}
	_, err = list(t, func(row scanner, _ *struct{}) error {
		var challengeID, userID string
		err := row.Scan(&challengeID, &userID)
		participants[challengeID] = append(participants[challengeID], userID)
		return err
	}, strings.Join(queries, " UNION "), string(encoded))
	return participants, err
}
