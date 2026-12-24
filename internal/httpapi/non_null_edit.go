package httpapi

import (
	"encoding/json"
	"errors"
	"reflect"

	"github.com/danielgtaylor/huma/v2"
)

// nonNullEdit refuses null, which huma takes for an absent field.
type nonNullEdit[T any] struct {
	value *T
}

func (e *nonNullEdit[T]) UnmarshalJSON(data []byte) error {
	if string(data) == "null" {
		return errors.New("null is not possible here")
	}
	return json.Unmarshal(data, &e.value)
}

func (nonNullEdit[T]) Schema(registry huma.Registry) *huma.Schema {
	schema := huma.SchemaFromType(registry, reflect.TypeFor[T]())
	schema.Nullable = false
	return schema
}
