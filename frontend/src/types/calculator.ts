export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power' | 'percentage';
export type Operation = BinaryOperation | 'sqrt';

export interface BinaryCalculationRequest {
  operation: BinaryOperation;
  a: number;
  b: number;
}

export interface UnaryCalculationRequest {
  operation: 'sqrt';
  a: number;
}

export type CalculationRequest = BinaryCalculationRequest | UnaryCalculationRequest;

export interface CalculationResponse {
  operation: Operation;
  result: number;
  expression: string;
}

export interface CalculationErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
