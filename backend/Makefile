.PHONY: run test coverage

run:
	go run ./cmd/server

test:
	go test -v -race ./...

coverage:
	go test -v -race -coverprofile=coverage.out ./... && go tool cover -func=coverage.out
