package calculator

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCalculateEndpoint(t *testing.T) {
	tests := []struct {
		name string
		body string
		want calculateResponse
	}{
		{"add", `{"operation":"add","a":20,"b":22}`, calculateResponse{"add", 42, "20 + 22"}},
		{"subtract", `{"operation":"subtract","a":0,"b":2}`, calculateResponse{"subtract", -2, "0 - 2"}},
		{"multiply", `{"operation":"multiply","a":6,"b":7}`, calculateResponse{"multiply", 42, "6 * 7"}},
		{"divide", `{"operation":"divide","a":1,"b":2}`, calculateResponse{"divide", 0.5, "1 / 2"}},
		{"power", `{"operation":"power","a":2,"b":0}`, calculateResponse{"power", 1, "2 ^ 0"}},
		{"percentage", `{"operation":"percentage","a":15,"b":80}`, calculateResponse{"percentage", 12, "15% of 80"}},
		{"sqrt", `{"operation":"sqrt","a":16}`, calculateResponse{"sqrt", 4, "sqrt(16)"}},
		{"sqrt ignores b", `{"operation":"sqrt","a":16,"b":99}`, calculateResponse{"sqrt", 4, "sqrt(16)"}},
		{"binary64 rounding", `{"operation":"add","a":0.1,"b":0.2}`, calculateResponse{"add", 0.30000000000000004, "0.1 + 0.2"}},
	}

	handler := NewHandler()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/v1/calculate", strings.NewReader(tt.body)))
			var got calculateResponse
			checkJSONResponse(t, response, http.StatusOK, &got)
			if got != tt.want {
				t.Errorf("got %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestCalculateEndpointErrors(t *testing.T) {
	tests := []struct {
		name   string
		body   string
		status int
		code   string
	}{
		{"empty body", "", 400, "INVALID_JSON"},
		{"malformed JSON", `{"operation":`, 400, "INVALID_JSON"},
		{"trailing object", `{"operation":"sqrt","a":4}{}`, 400, "INVALID_JSON"},
		{"trailing junk", `{"operation":"sqrt","a":4}xyz`, 400, "INVALID_JSON"},
		{"unknown field", `{"operation":"sqrt","a":4,"c":2}`, 400, "INVALID_JSON"},
		{"array", `[]`, 400, "INVALID_JSON"},
		{"null object", `null`, 400, "INVALID_JSON"},
		{"no operation", `{"a":1,"b":2}`, 400, "MISSING_OPERATION"},
		{"null operation", `{"operation":null,"a":1,"b":2}`, 400, "MISSING_OPERATION"},
		{"invalid operation", `{"operation":"modulo","a":1,"b":2}`, 400, "INVALID_OPERATION"},
		{"no a", `{"operation":"add","b":2}`, 400, "MISSING_OPERAND"},
		{"null a", `{"operation":"sqrt","a":null}`, 400, "MISSING_OPERAND"},
		{"no b", `{"operation":"add","a":1}`, 400, "MISSING_OPERAND"},
		{"null b", `{"operation":"multiply","a":1,"b":null}`, 400, "MISSING_OPERAND"},
		{"string a", `{"operation":"sqrt","a":"4"}`, 400, "INVALID_INPUT"},
		{"string b", `{"operation":"add","a":1,"b":"2"}`, 400, "INVALID_INPUT"},
		{"NaN token", `{"operation":"sqrt","a":NaN}`, 400, "INVALID_JSON"},
		{"Inf token", `{"operation":"sqrt","a":Inf}`, 400, "INVALID_JSON"},
		{"out of range a", `{"operation":"sqrt","a":1e309}`, 400, "INVALID_INPUT"},
		{"out of range b", `{"operation":"add","a":1,"b":1e309}`, 400, "INVALID_INPUT"},
		{"division by zero", `{"operation":"divide","a":1,"b":0}`, 422, "DIVISION_BY_ZERO"},
		{"division by negative zero", `{"operation":"divide","a":1,"b":-0}`, 422, "DIVISION_BY_ZERO"},
		{"negative square root", `{"operation":"sqrt","a":-1}`, 422, "NEGATIVE_SQRT"},
		{"overflow", `{"operation":"power","a":10,"b":309}`, 422, "OVERFLOW"},
		{"non-real power", `{"operation":"power","a":-2,"b":0.5}`, 422, "INVALID_RESULT"},
		{"oversized body", `{"operation":"sqrt","a":4}` + strings.Repeat(" ", maxRequestBytes), 413, "BODY_TOO_LARGE"},
	}

	handler := NewHandler()
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/v1/calculate", strings.NewReader(tt.body)))
			var got errorResponse
			checkJSONResponse(t, response, tt.status, &got)
			if got.Error.Code != tt.code || got.Error.Message == "" {
				t.Errorf("got %+v, want code %s and a message", got.Error, tt.code)
			}
			if tt.code == "DIVISION_BY_ZERO" && got.Error.Message != "Division by zero is not allowed" {
				t.Errorf("unexpected division-by-zero message %q", got.Error.Message)
			}
		})
	}
}

func TestHealthEndpoint(t *testing.T) {
	response := httptest.NewRecorder()
	NewHandler().ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/health", nil))
	var got map[string]string
	checkJSONResponse(t, response, http.StatusOK, &got)
	if got["status"] != "ok" {
		t.Errorf("got %v, want status ok", got)
	}
}

func checkJSONResponse(t *testing.T, response *httptest.ResponseRecorder, status int, dest any) {
	t.Helper()
	if response.Code != status {
		t.Fatalf("got HTTP %d, want %d; body: %s", response.Code, status, response.Body)
	}
	if got := response.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("got Content-Type %q, want application/json", got)
	}
	decoder := json.NewDecoder(response.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dest); err != nil {
		t.Fatalf("decode response: %v", err)
	}
}
