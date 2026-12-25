package service

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"path"
	"strconv"
	"strings"
	"time"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/raster"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// Room for a suffix within the 255 bytes that file systems allow.
const maxFileNameBytes = 100

const (
	writeupName   = "README.md"
	collectedName = "writeups.md"
)

var ErrArchiveRunning = errors.New("an account can download one archive of writeups at a time")

// WriteupArchive is a zip of the current writeups of a competition: a directory for each, with the text and the
// pictures that it shows, and one document with those of the solved challenges. Close ends it.
type WriteupArchive struct {
	// Name is the handle of the competition, safe as a file name.
	Name          string
	service       *Service
	userID        string
	competitionID string
	files         []archivedFile
}

// archivedFile holds its text, or the hash of a stored picture.
type archivedFile struct {
	path    string
	at      time.Time
	text    string
	picture string
}

// WriteupArchive reads all but the pictures, which WriteZip takes from the disk one at a time.
func (s *Service) WriteupArchive(
	ctx context.Context, actor Actor, competitionID string,
) (archive *WriteupArchive, err error) {
	var competition model.Competition
	var challenges []model.BoardChallenge
	var writeups map[string]model.Writeup
	pictures := map[string]map[string]storedPicture{}
	acquired := false
	defer func() {
		if acquired && archive == nil {
			s.archives.release(actor.user.ID)
		}
	}()
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if competition, err = authorizeCompetition(tx, actor, viewTeam, competitionID); err != nil {
			return err
		}
		if acquired = s.archives.acquire(actor.user.ID, 1); !acquired {
			return ErrArchiveRunning
		}
		if challenges, err = tx.Challenges(competitionID); err != nil {
			return err
		}
		if writeups, err = tx.CurrentWriteups(competitionID); err != nil {
			return err
		}
		for id := range writeups {
			if pictures[id], err = teamPictures(tx, id); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	name := fileName(competition.Handle, "competition")
	return &WriteupArchive{
		Name: name, service: s, userID: actor.user.ID, competitionID: competitionID,
		files: archivedFiles(name, competition.Name, challenges, writeups, pictures),
	}, nil
}

func (a *WriteupArchive) Close() { a.service.archives.release(a.userID) }

// WriteZip writes the zip. After an error, what it wrote is no complete archive.
func (a *WriteupArchive) WriteZip(ctx context.Context, w io.Writer) error {
	archive := zip.NewWriter(w)
	for _, file := range a.files {
		// The competition can be deleted while its archive is written.
		if err := a.service.checkCompetitionLasts(ctx, a.competitionID); err != nil {
			return err
		}
		if err := a.add(archive, file); err != nil {
			// Without Close, which would write the directory that makes a zip readable.
			return err
		}
	}
	return archive.Close()
}

func (a *WriteupArchive) add(archive *zip.Writer, file archivedFile) error {
	header := &zip.FileHeader{Name: file.path, Method: zip.Deflate, Modified: file.at}
	if file.picture == "" {
		entry, err := archive.CreateHeader(header)
		if err != nil {
			return err
		}
		_, err = io.WriteString(entry, file.text)
		return err
	}
	hash, ok := blob.ParseHash(file.picture)
	if !ok {
		return fmt.Errorf("the stored hash of %s is invalid", file.path)
	}
	// Before the header, so that a missing picture leaves no empty file.
	content, err := a.service.files.Open(hash)
	if errors.Is(err, fs.ErrNotExist) {
		log.Warn("service", "open picture %s for writeup archive failed, the archive omits it", hash)
		return nil
	}
	if err != nil {
		return err
	}
	defer func() { _ = content.Close() }()
	// Pictures are compressed already.
	header.Method = zip.Store
	entry, err := archive.CreateHeader(header)
	if err != nil {
		return err
	}
	_, err = io.Copy(entry, content)
	return err
}

type storedPicture struct {
	name   string
	hash   string
	format raster.Format
	at     time.Time
}

// teamPictures returns, by name, the files of the team that a writeup of the challenge can show.
func teamPictures(tx *store.Tx, challengeID string) (map[string]storedPicture, error) {
	attachments, err := tx.Attachments(challengeID)
	pictures := map[string]storedPicture{}
	for _, attachment := range attachments {
		current := attachment.Current()
		if attachment.Source == model.SourceTeam && current.Image != nil {
			pictures[attachment.Name] = storedPicture{attachment.Name, current.SHA256, current.Image.Format, current.At}
		}
	}
	return pictures, err
}

// archivedFiles keeps the order of the challenges, which is that of the board.
func archivedFiles(
	root, competition string, challenges []model.BoardChallenge,
	writeups map[string]model.Writeup, pictures map[string]map[string]storedPicture,
) []archivedFile {
	var written []model.BoardChallenge
	for _, challenge := range challenges {
		if _, ok := writeups[challenge.ID]; ok {
			written = append(written, challenge)
		}
	}

	paths := newDirectories(written)
	var collected strings.Builder
	collected.WriteString("# " + markdownLine(competition) + "\n")
	var files []archivedFile
	var newest time.Time
	sections := 0
	for _, challenge := range written {
		writeup := writeups[challenge.ID]
		directory := paths.add(challenge.Category, challenge.Name)
		shown := newPictureFiles()
		text, fromRoot := placePictures(writeup.Text, directory, pictures[challenge.ID], shown)
		files = append(files, archivedFile{path: path.Join(root, directory, writeupName), at: *writeup.At, text: text})
		for _, picture := range shown.files {
			picture.path = path.Join(root, directory, picture.path)
			files = append(files, picture)
		}
		if writeup.At.After(newest) {
			newest = *writeup.At
		}
		if challenge.State == model.StateSolved {
			sections++
			collected.WriteString(section(challenge, suffixLabels(fromRoot, strconv.Itoa(sections))))
		}
	}
	if sections > 0 {
		document := archivedFile{path: path.Join(root, collectedName), at: newest, text: collected.String()}
		files = append([]archivedFile{document}, files...)
	}
	return files
}

// placePictures returns the text for its own directory and the same for the root, and adds the pictures that it
// shows to the files of the directory.
func placePictures(
	text, directory string, pictures map[string]storedPicture, files *pictureFiles,
) (own, fromRoot string) {
	own = replacePictureAddresses(text, func(address string) (string, bool) {
		picture, ok := namedPicture(pictures, address)
		if !ok {
			return "", false
		}
		// The address stays as written while the file keeps its name.
		name := files.add(picture)
		return name, name != picture.name
	})
	fromRoot = replacePictureAddresses(text, func(address string) (string, bool) {
		picture, ok := namedPicture(pictures, address)
		if !ok {
			return "", false
		}
		return path.Join(directory, files.add(picture)), true
	})
	return own, fromRoot
}

// pictureFiles are the pictures of one directory, with paths inside it.
type pictureFiles struct {
	taken map[string]bool
	names map[storedPicture]string
	files []archivedFile
}

func newPictureFiles() *pictureFiles {
	return &pictureFiles{taken: map[string]bool{foldName(writeupName): true}, names: map[storedPicture]string{}}
}

func (p *pictureFiles) add(picture storedPicture) string {
	if name, ok := p.names[picture]; ok {
		return name
	}
	name := pictureName(picture.name, picture.format, p.taken)
	p.names[picture] = name
	p.files = append(p.files, archivedFile{path: name, at: picture.at, picture: picture.hash})
	return name
}

// section is the part of one challenge in the collected document.
func section(challenge model.BoardChallenge, text string) string {
	section := "\n## " + markdownLine(challenge.Name) + "\n\n"
	var facts []string
	if challenge.Category != "" {
		facts = append(facts, markdownLine(challenge.Category))
	}
	if challenge.Points != nil {
		facts = append(facts, fmt.Sprintf("%d pts", *challenge.Points))
	}
	if len(facts) > 0 {
		section += strings.Join(facts, " · ") + "\n\n"
	}
	return section + nestMarkdown(text, 3)
}

// markdownLine writes a name so that Markdown shows it as it is, without the characters that hide or reorder text.
func markdownLine(name string) string {
	var escaped strings.Builder
	for _, r := range name {
		if unicode.In(r, unicode.Cc, unicode.Cf, unicode.Zl, unicode.Zp) {
			continue
		}
		// The punctuation that can format a heading. A backslash before the rest would only clutter the source.
		if strings.ContainsRune("\\`*_[]<>&~#", r) {
			escaped.WriteByte('\\')
		}
		escaped.WriteRune(r)
	}
	return escaped.String()
}

type directories struct {
	// taken holds the folded paths, because some file systems ignore case.
	taken map[string]bool
	// categories spells the directory of a category as its first challenge does.
	categories map[string]string
}

// newDirectories reserves the directory of each category, so that no challenge without one takes it.
func newDirectories(challenges []model.BoardChallenge) directories {
	d := directories{taken: map[string]bool{}, categories: map[string]string{}}
	for _, challenge := range challenges {
		if challenge.Category == "" {
			continue
		}
		name := fileName(challenge.Category, "category")
		folded := foldName(name)
		if d.categories[folded] == "" {
			d.categories[folded] = name
			d.taken[folded] = true
		}
	}
	return d
}

// add returns a directory of its own for a challenge, inside that of its category.
func (d directories) add(category, name string) string {
	parent := ""
	if category != "" {
		parent = d.categories[foldName(fileName(category, "category"))]
	}
	base := path.Join(parent, fileName(name, "challenge"))
	directory := base
	for n := 2; d.taken[foldName(directory)]; n++ {
		directory = fmt.Sprintf("%s-%d", base, n)
	}
	d.taken[foldName(directory)] = true
	return directory
}

// fileName keeps the letters and digits of a text, so that no name leaves its directory or fails on a file system.
func fileName(text, fallback string) string {
	var name strings.Builder
	separated := false
	// Some file systems hold both spellings of an accented letter as one name.
	for _, r := range norm.NFC.String(text) {
		if !unicode.IsLetter(r) && !unicode.IsNumber(r) && !unicode.IsMark(r) && r != '_' {
			separated = name.Len() > 0
			continue
		}
		next := string(r)
		if separated {
			next, separated = "-"+next, false
		}
		if name.Len()+len(next) > maxFileNameBytes {
			break
		}
		name.WriteString(next)
	}
	switch result := name.String(); {
	case !strings.ContainsFunc(result, isLetterOrNumber):
		return fallback
	case isDeviceName(result):
		return result + "_"
	default:
		return result
	}
}

// Some letters, such as the Hangul filler, show as blank.
func isLetterOrNumber(r rune) bool {
	return (unicode.IsLetter(r) || unicode.IsNumber(r)) && !unicode.Is(unicode.Other_Default_Ignorable_Code_Point, r)
}

// foldName is the same for names that differ only in case, also for letters such as the long s.
func foldName(name string) string { return strings.ToLower(strings.ToUpper(name)) }

// pictureName keeps a name that a link can hold as it is, and otherwise makes one with the ending of the format.
func pictureName(name string, format raster.Format, taken map[string]bool) string {
	stem := strings.TrimSuffix(name, path.Ext(name))
	ending := path.Ext(name)
	if !isPlainFileName(name) {
		stem, ending = fileName(stem, "picture"), "."+string(format)
	}
	unique := stem + ending
	for n := 2; taken[foldName(unique)]; n++ {
		unique = fmt.Sprintf("%s-%d%s", stem, n, ending)
	}
	taken[foldName(unique)] = true
	return unique
}

// isPlainFileName is true for a name that every file system takes and that Markdown needs no escape for.
func isPlainFileName(name string) bool {
	stem, _, _ := strings.Cut(name, ".")
	other := func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsNumber(r) && !unicode.IsMark(r) && !strings.ContainsRune("._-", r)
	}
	return name != "" && len(name) <= maxFileNameBytes && norm.NFC.IsNormalString(name) &&
		!strings.ContainsFunc(name, other) && !strings.HasPrefix(name, ".") && !strings.HasSuffix(name, ".") &&
		!isDeviceName(stem)
}

// Windows opens a device for these names, with any extension.
func isDeviceName(name string) bool {
	switch upper := strings.ToUpper(name); upper {
	case "CON", "PRN", "AUX", "NUL":
		return true
	default:
		port := []rune(upper)
		return len(port) == 4 && (upper[:3] == "COM" || upper[:3] == "LPT") && unicode.IsNumber(port[3])
	}
}
