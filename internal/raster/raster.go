// Package raster reads the format and the size of a picture from its headers, without decoding it.
package raster

import (
	"bytes"
	"encoding/binary"
	"image"
	_ "image/gif"  // registers the format
	_ "image/jpeg" // registers the format
	_ "image/png"  // registers the format
	"io"
)

type Format string

const (
	PNG  Format = "png"
	JPEG Format = "jpeg"
	GIF  Format = "gif"
)

// Limits on what a browser may decode. A file of a few KB can have 40 megapixels, which take it 200 to 500 MB.
const (
	MaxBytes  = 10 << 20
	maxPixels = 40_000_000
	maxSide   = 16384
)

type Image struct {
	Format        Format
	Width, Height int
}

// Read returns false for content that is not a PNG, JPEG or GIF, is over a limit or is animated.
// The error is the reader's: it says nothing about the content.
func Read(content io.Reader, size int64) (Image, bool, error) {
	if size > MaxBytes {
		return Image{}, false, nil
	}
	// Content that is no picture is not held in memory whole.
	source := &failingReader{reader: io.LimitReader(content, MaxBytes)}
	var head bytes.Buffer
	config, format, err := image.DecodeConfig(io.TeeReader(source, &head))
	if source.err != nil {
		return Image{}, false, source.err
	}
	if err != nil {
		return Image{}, false, nil
	}
	if _, err := head.ReadFrom(source); err != nil {
		return Image{}, false, err
	}
	file := head.Bytes()
	picture := Image{Format(format), config.Width, config.Height}
	switch picture.Format {
	case PNG:
		return picture, !isAnimated(file) && areSmall(pngSizes(file)), nil
	case JPEG:
		return picture, areSmall(jpegSizes(file)), nil
	case GIF:
		return picture, isStillGIF(file, picture.Width, picture.Height) &&
			areSmall([]dimensions{{picture.Width, picture.Height}}), nil
	}
	return Image{}, false, nil
}

// failingReader keeps the error of its reader, which image.DecodeConfig reports as an unknown format.
type failingReader struct {
	reader io.Reader
	err    error
}

func (r *failingReader) Read(p []byte) (int, error) {
	n, err := r.reader.Read(p)
	if err != nil && err != io.EOF {
		r.err = err
	}
	return n, err
}

// dimensions are the width and height that a header names.
type dimensions struct{ width, height int }

// areSmall adds up the pictures, because a browser also decodes one inside another, such as the gain map of a photo.
func areSmall(pictures []dimensions) bool {
	pixels := 0
	for _, p := range pictures {
		if p.width < 1 || p.height < 1 || p.width > maxSide || p.height > maxSide {
			return false
		}
		pixels += p.width * p.height
	}
	return pixels <= maxPixels
}

// isAnimated looks for the chunk that starts an animation. Each of its frames can have the full size.
func isAnimated(file []byte) bool { return bytes.Contains(file, []byte("\x00\x00\x00\x08acTL")) }

// pngSizes reads every IHDR chunk in the file: its length, its name, the width and the height.
func pngSizes(file []byte) (sizes []dimensions) {
	for {
		_, rest, found := bytes.Cut(file, []byte("\x00\x00\x00\x0dIHDR"))
		if !found || len(rest) < 8 {
			return sizes
		}
		sizes = append(sizes, dimensions{
			width: int(binary.BigEndian.Uint32(rest)), height: int(binary.BigEndian.Uint32(rest[4:])),
		})
		file = rest
	}
}

// jpegSizes reads every frame header in the file: a marker from FFC0 to FFCF, the length, the precision, the height,
// the width and the number of components, which the length depends on. Compressed data never has such a marker.
func jpegSizes(file []byte) (sizes []dimensions) {
	for {
		at := bytes.IndexByte(file, 0xff)
		if at < 0 || len(file)-at < 10 {
			return sizes
		}
		file = file[at+1:]
		length, components := int(binary.BigEndian.Uint16(file[1:])), int(file[8])
		if file[0]&0xf0 != 0xc0 || components < 1 || components > 4 || length != 8+3*components {
			continue
		}
		sizes = append(sizes, dimensions{
			width: int(binary.BigEndian.Uint16(file[6:])), height: int(binary.BigEndian.Uint16(file[4:])),
		})
	}
}

// isStillGIF walks the blocks of a GIF without decompressing them. It is true for one frame inside the screen that
// the header names: a browser enlarges the screen to a frame that reaches outside it.
func isStillGIF(file []byte, width, height int) bool {
	const screenEnd, extension, frame, trailer = 13, 0x21, 0x2c, 0x3b
	if len(file) < screenEnd {
		return false
	}
	at, frames := screenEnd+colorTableBytes(file[10]), 0
	for at < len(file) {
		switch file[at] {
		case trailer:
			return frames == 1
		case extension:
			at = afterSubBlocks(file, at+2)
		case frame:
			if len(file)-at < 10 {
				return false
			}
			field := func(i int) int { return int(binary.LittleEndian.Uint16(file[at+i:])) }
			if frames++; frames > 1 || field(1)+field(5) > width || field(3)+field(7) > height {
				return false
			}
			// The descriptor, the color table and the code size of the compression come before the data.
			at = afterSubBlocks(file, at+10+colorTableBytes(file[at+9])+1)
		default:
			return false
		}
	}
	return false
}

func colorTableBytes(flags byte) int {
	if flags&0x80 == 0 {
		return 0
	}
	return 3 << (flags&7 + 1)
}

// afterSubBlocks skips the blocks that each start with their length, to the one of length zero.
func afterSubBlocks(file []byte, at int) int {
	for at < len(file) && file[at] != 0 {
		at += 1 + int(file[at])
	}
	return at + 1
}
