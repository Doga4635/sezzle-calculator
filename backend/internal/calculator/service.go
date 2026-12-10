package calculator

import (
	"math"
	"strconv"
)

// Calculation contains the numeric result and its human-readable expression.
type Calculation struct {
	Value      float64
	Expression string
}

type calculationError struct {
	code    string
	message string
}

func (e *calculationError) Error() string { return e.message }

// Calculate evaluates an operation. Percentage computes a percent of b.
// Square root ignores b.
func Calculate(operation string, a float64, b *float64) (Calculation, error) {
	if !isFinite(a) {
		return Calculation{}, &calculationError{"INVALID_INPUT", "Operand a must be finite"}
	}

	switch operation {
	case "sqrt":
		if a < 0 {
			return Calculation{}, &calculationError{"NEGATIVE_SQRT", "Square root of a negative number is not allowed"}
		}
		return Calculation{Value: math.Sqrt(a), Expression: "sqrt(" + formatNumber(a) + ")"}, nil
	case "add", "subtract", "multiply", "divide", "power", "percentage":
		if b == nil {
			return Calculation{}, &calculationError{"MISSING_OPERAND", "Operand b is required"}
		}
		if !isFinite(*b) {
			return Calculation{}, &calculationError{"INVALID_INPUT", "Operand b must be finite"}
		}
		return calculateBinary(operation, a, *b)
	default:
		return Calculation{}, &calculationError{"INVALID_OPERATION", "Unknown operation"}
	}
}

func calculateBinary(operation string, a, b float64) (Calculation, error) {
	var result float64
	var expression string
	left, right := formatNumber(a), formatNumber(b)

	switch operation {
	case "add":
		result, expression = a+b, left+" + "+right
	case "subtract":
		result, expression = a-b, left+" - "+right
	case "multiply":
		result, expression = a*b, left+" * "+right
	case "divide":
		if b == 0 {
			return Calculation{}, &calculationError{"DIVISION_BY_ZERO", "Division by zero is not allowed"}
		}
		result, expression = a/b, left+" / "+right
	case "power":
		result, expression = math.Pow(a, b), left+" ^ "+right
	case "percentage":
		// Multiply normalized fractions to avoid intermediate overflow or underflow.
		aFraction, aExponent := math.Frexp(a)
		bFraction, bExponent := math.Frexp(b)
		result = math.Ldexp(aFraction*bFraction/100, aExponent+bExponent)
		expression = left + "% of " + right
	default:
		return Calculation{}, &calculationError{"INVALID_OPERATION", "Unknown operation"}
	}

	if math.IsNaN(result) {
		return Calculation{}, &calculationError{"INVALID_RESULT", "Operation has no real-valued result"}
	}
	if math.IsInf(result, 0) {
		return Calculation{}, &calculationError{"OVERFLOW", "Result is outside the finite numeric range"}
	}
	return Calculation{Value: result, Expression: expression}, nil
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
}

func formatNumber(value float64) string {
	return strconv.FormatFloat(value, 'g', -1, 64)
}
