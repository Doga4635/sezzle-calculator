package calculator

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

const maxRequestBytes = 4 << 10

type calculateRequest struct {
	Operation string          `json:"operation"`
	A         *float64        `json:"a"`
	B         json.RawMessage `json:"b"`
}

type calculateResponse struct {
	Operation  string  `json:"operation"`
	Result     float64 `json:"result"`
	Expression string  `json:"expression"`
}

type errorResponse struct {
	Error errorDetail `json:"error"`
}

type errorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// NewHandler exposes the calculator API routes.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", health)
	mux.HandleFunc("POST /api/v1/calculate", calculate)
	return mux
}

func health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func calculate(w http.ResponseWriter, r *http.Request) {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxRequestBytes))
	decoder.DisallowUnknownFields()

	var request *calculateRequest
	if err := decoder.Decode(&request); err != nil {
		var invalidType *json.UnmarshalTypeError
		if errors.As(err, &invalidType) && invalidType.Field == "a" {
			writeError(w, http.StatusBadRequest, "INVALID_INPUT", "Operand a must be a finite JSON number")
		} else {
			writeDecodeError(w, err)
		}
		return
	}
	if err := decoder.Decode(new(json.RawMessage)); err != io.EOF {
		writeDecodeError(w, err)
		return
	}
	if request == nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "Request body must be a JSON object")
		return
	}
	if request.Operation == "" {
		writeError(w, http.StatusBadRequest, "MISSING_OPERATION", "Operation is required")
		return
	}
	if request.A == nil {
		writeError(w, http.StatusBadRequest, "MISSING_OPERAND", "Operand a is required")
		return
	}

	var b *float64
	if request.Operation != "sqrt" && len(request.B) != 0 {
		if err := json.Unmarshal(request.B, &b); err != nil {
			writeError(w, http.StatusBadRequest, "INVALID_INPUT", "Operand b must be a finite JSON number")
			return
		}
	}

	result, err := Calculate(request.Operation, *request.A, b)
	if err != nil {
		var invalid *calculationError
		if !errors.As(err, &invalid) {
			writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected error occurred")
			return
		}
		status := http.StatusUnprocessableEntity
		if invalid.code == "INVALID_OPERATION" || invalid.code == "MISSING_OPERAND" || invalid.code == "INVALID_INPUT" {
			status = http.StatusBadRequest
		}
		writeError(w, status, invalid.code, invalid.message)
		return
	}
	writeJSON(w, http.StatusOK, calculateResponse{request.Operation, result.Value, result.Expression})
}

func writeDecodeError(w http.ResponseWriter, err error) {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		writeError(w, http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE", "Request body is too large")
		return
	}
	writeError(w, http.StatusBadRequest, "INVALID_JSON", "Request body must be a single JSON object with valid fields")
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorResponse{Error: errorDetail{Code: code, Message: message}})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	// All response types contain only strings or validated finite numbers.
	_ = json.NewEncoder(w).Encode(body)
}
