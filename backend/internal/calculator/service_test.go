package calculator

import (
	"errors"
	"math"
	"testing"
)

func operand(value float64) *float64 { return &value }

func TestCalculate(t *testing.T) {
	tests := []struct {
		name       string
		operation  string
		a          float64
		b          *float64
		want       float64
		expression string
	}{
		{"addition", "add", 20, operand(22), 42, "20 + 22"},
		{"subtraction", "subtract", 2, operand(7), -5, "2 - 7"},
		{"multiplication", "multiply", -3, operand(14), -42, "-3 * 14"},
		{"division", "divide", 5, operand(2), 2.5, "5 / 2"},
		{"zero numerator", "divide", 0, operand(2), 0, "0 / 2"},
		{"power", "power", 3, operand(4), 81, "3 ^ 4"},
		{"negative exponent", "power", 2, operand(-3), 0.125, "2 ^ -3"},
		{"fractional exponent", "power", 9, operand(0.5), 3, "9 ^ 0.5"},
		{"percentage", "percentage", 15, operand(80), 12, "15% of 80"},
		{"square root", "sqrt", 49, nil, 7, "sqrt(49)"},
		{"square root of zero", "sqrt", 0, nil, 0, "sqrt(0)"},
		{"square root ignores b", "sqrt", 4, operand(math.Inf(1)), 2, "sqrt(4)"},
		{"binary64 rounding", "add", 0.1, operand(0.2), 0.30000000000000004, "0.1 + 0.2"},
		{"recurring quotient", "divide", 1, operand(3), 1.0 / 3, "1 / 3"},
		{"subnormal operand", "add", math.SmallestNonzeroFloat64, operand(0), math.SmallestNonzeroFloat64, "5e-324 + 0"},
		{"percentage avoids intermediate overflow", "percentage", 100, operand(math.MaxFloat64), math.MaxFloat64, "100% of 1.7976931348623157e+308"},
		{"percentage preserves representable tiny values", "percentage", math.SmallestNonzeroFloat64, operand(100), math.SmallestNonzeroFloat64, "5e-324% of 100"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Calculate(tt.operation, tt.a, tt.b)
			if err != nil {
				t.Fatal(err)
			}
			if got.Value != tt.want || got.Expression != tt.expression {
				t.Errorf("got %+v, want %g and %q", got, tt.want, tt.expression)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name      string
		operation string
		a         float64
		b         *float64
		code      string
	}{
		{"missing b", "add", 1, nil, "MISSING_OPERAND"},
		{"invalid operation", "modulo", 1, nil, "INVALID_OPERATION"},
		{"NaN a", "add", math.NaN(), operand(1), "INVALID_INPUT"},
		{"infinite a", "sqrt", math.Inf(1), nil, "INVALID_INPUT"},
		{"NaN b", "power", 1, operand(math.NaN()), "INVALID_INPUT"},
		{"infinite b", "multiply", 1, operand(math.Inf(-1)), "INVALID_INPUT"},
		{"division by zero", "divide", 2, operand(0), "DIVISION_BY_ZERO"},
		{"division by negative zero", "divide", 2, operand(math.Copysign(0, -1)), "DIVISION_BY_ZERO"},
		{"negative square root", "sqrt", -1, nil, "NEGATIVE_SQRT"},
		{"non-real power", "power", -4, operand(0.5), "INVALID_RESULT"},
		{"addition overflow", "add", math.MaxFloat64, operand(math.MaxFloat64), "OVERFLOW"},
		{"subtraction overflow", "subtract", -math.MaxFloat64, operand(math.MaxFloat64), "OVERFLOW"},
		{"multiplication overflow", "multiply", math.MaxFloat64, operand(2), "OVERFLOW"},
		{"division overflow", "divide", 1, operand(math.SmallestNonzeroFloat64), "OVERFLOW"},
		{"power overflow", "power", 2, operand(1024), "OVERFLOW"},
		{"percentage overflow", "percentage", 200, operand(math.MaxFloat64), "OVERFLOW"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := Calculate(tt.operation, tt.a, tt.b)
			var invalid *calculationError
			if !errors.As(err, &invalid) || invalid.code != tt.code || invalid.message == "" {
				t.Errorf("got error %v, want code %s and a message", err, tt.code)
			}
		})
	}
}
