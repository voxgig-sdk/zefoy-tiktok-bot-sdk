package core

import "encoding/json"

type ZefoyTiktokBotError struct {
	IsZefoyTiktokBotError bool
	Sdk                string
	Code               string
	Msg                string
	// Reachable for a debugger, invisible to a serialiser: the context holds
	// the live spec and options, and an error is what gets logged.
	Ctx    *Context `json:"-"`
	Result any
	Spec   any
	// The HTTP status, -1 when there was no response.
	Status int
}

func NewZefoyTiktokBotError(code string, msg string, ctx *Context) *ZefoyTiktokBotError {
	return &ZefoyTiktokBotError{
		IsZefoyTiktokBotError: true,
		Sdk:                "ZefoyTiktokBot",
		Code:               code,
		Msg:                msg,
		Ctx:                ctx,
		Status:             -1,
	}
}

func (e *ZefoyTiktokBotError) NotFound() bool {
	return 404 == e.Status
}

func (e *ZefoyTiktokBotError) Error() string {
	return e.Msg
}

// What makeError attached is already cleaned; the context is not part of
// the record.
func (e *ZefoyTiktokBotError) Record() map[string]any {
	return map[string]any{
		"sdk":     e.Sdk,
		"code":    e.Code,
		"message": e.Msg,
		"status":  e.Status,
		"result":  e.Result,
		"spec":    e.Spec,
	}
}

func (e *ZefoyTiktokBotError) MarshalJSON() ([]byte, error) {
	return json.Marshal(e.Record())
}
