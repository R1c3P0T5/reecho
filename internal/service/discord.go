package service

import (
	"errors"
	"regexp"
	"strings"
)

var ErrInvalidDiscordName = errors.New(
	"a Discord user name has 2 to 32 letters a-z, digits, underscores and periods, without two periods in a row")

// The rules of Discord for user names: https://support.discord.com/hc/en-us/articles/12620128861463
var discordName = regexp.MustCompile(`^[a-zA-Z0-9_.]{2,32}$`)

// trimDiscordName drops a leading @ and lowercases the name, as Discord does. Empty text is accepted.
func trimDiscordName(name string) (string, error) {
	name = strings.TrimPrefix(strings.TrimSpace(name), "@")
	if name != "" && (!discordName.MatchString(name) || strings.Contains(name, "..")) {
		return "", ErrInvalidDiscordName
	}
	return strings.ToLower(name), nil
}
