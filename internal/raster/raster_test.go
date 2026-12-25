package raster

import (
	"bytes"
	"encoding/binary"
	"errors"
	"hash/crc32"
	"image"
	"image/color"
	"image/gif"
	"image/jpeg"
	"io"
	"slices"
	"testing"
	"testing/iotest"
)

// pngHeader is what a small file needs to announce a picture of any size.
func pngHeader(width, height uint32) []byte {
	header := binary.BigEndian.AppendUint32([]byte("IHDR"), width)
	header = append(binary.BigEndian.AppendUint32(header, height), 8, 2, 0, 0, 0)
	file := append([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x0d"), header...)
	return binary.BigEndian.AppendUint32(file, crc32.ChecksumIEEE(header))
}

// jpegHeader is a frame header of one component.
func jpegHeader(width, height uint16) []byte {
	header := binary.BigEndian.AppendUint16([]byte("\xff\xc2\x00\x0b\x08"), height)
	return append(binary.BigEndian.AppendUint16(header, width), 1, 1, 0x11, 0)
}

func TestFailedReadIsNotAnAnswer(t *testing.T) {
	for name, start := range map[string][]byte{"before the header": nil, "after the header": pngHeader(1, 1)} {
		content := io.MultiReader(bytes.NewReader(start), iotest.ErrReader(io.ErrClosedPipe))
		if _, _, err := Read(content, 100); !errors.Is(err, io.ErrClosedPipe) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestOnlySafePicturesAreShown(t *testing.T) {
	picture := image.NewGray(image.Rect(0, 0, 30, 20))
	var photo, still, animation, outside bytes.Buffer
	frame := image.NewPaletted(picture.Bounds(), color.Palette{color.Black, color.White})
	encode := func(to *bytes.Buffer, g gif.GIF) {
		if err := gif.EncodeAll(to, &g); err != nil {
			t.Fatal(err)
		}
	}
	encode(&still, gif.GIF{Image: []*image.Paletted{frame}, Delay: []int{0}})
	encode(&animation, gif.GIF{Image: []*image.Paletted{frame, frame}, Delay: []int{1, 1}})
	encode(&outside, gif.GIF{Image: []*image.Paletted{frame}, Delay: []int{0}})
	// The logical screen follows the signature.
	binary.LittleEndian.PutUint16(outside.Bytes()[6:], 1)
	if err := jpeg.Encode(&photo, picture, nil); err != nil {
		t.Fatal(err)
	}
	for name, c := range map[string]struct {
		content []byte
		size    int64
		want    Image
	}{
		"PNG":              {pngHeader(8000, 5000), 100, Image{PNG, 8000, 5000}},
		"JPEG":             {photo.Bytes(), 100, Image{JPEG, 30, 20}},
		"too many pixels":  {pngHeader(8001, 5000), 100, Image{}},
		"too wide":         {pngHeader(16385, 1), 100, Image{}},
		"overflowing size": {pngHeader(1<<31-1, 1<<31-1), 100, Image{}},
		"too large":        {pngHeader(1, 1), MaxBytes + 1, Image{}},
		// A browser follows metadata to a second picture and decodes that too.
		"JPEG with a small picture inside": {slices.Concat(photo.Bytes(), jpegHeader(160, 120)), 100, Image{JPEG, 30, 20}},
		"JPEG with a large picture inside": {slices.Concat(photo.Bytes(), jpegHeader(12000, 12000)), 100, Image{}},
		"PNG with a large picture inside":  {slices.Concat(pngHeader(1, 1), pngHeader(12000, 12000)), 100, Image{}},
		"animated PNG":                     {slices.Concat(pngHeader(1, 1), []byte("\x00\x00\x00\x08acTL")), 100, Image{}},
		"GIF":                              {still.Bytes(), 100, Image{GIF, 30, 20}},
		"animated GIF":                     {animation.Bytes(), 100, Image{}},
		// Browsers follow the frame, so the header would understate the size.
		"GIF with a frame outside its screen": {outside.Bytes(), 100, Image{}},
		"GIF cut before its end":              {still.Bytes()[:still.Len()-1], 100, Image{}},
		"SVG":                                 {[]byte(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`), 100, Image{}},
	} {
		got, ok, err := Read(bytes.NewReader(c.content), c.size)
		if err != nil {
			t.Errorf("%s: %v", name, err)
		}
		if want := c.want != (Image{}); ok != want || ok && got != c.want {
			t.Errorf("%s: read %+v, %t, want %+v, %t", name, got, ok, c.want, want)
		}
	}
}
