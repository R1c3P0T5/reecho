package httpapi

import (
	"encoding/json"
	"reflect"

	"github.com/danielgtaylor/huma/v2"
)

// nullableEdit tells null, which clears the field, from an absent field.
type nullableEdit[T any] struct {
	value **T
}

func (e *nullableEdit[T]) UnmarshalJSON(data []byte) error {
	e.value = new(*T)
	return json.Unmarshal(data, e.value)
}

func (nullableEdit[T]) Schema(registry huma.Registry) *huma.Schema {
	schema := huma.SchemaFromType(registry, reflect.TypeFor[T]())
	schema.Nullable = true
	return schema
}
