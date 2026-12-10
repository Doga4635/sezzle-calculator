FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY cmd/ ./cmd/
COPY internal/ ./internal/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/calculator ./cmd/server

FROM alpine:3.23
COPY --from=build /out/calculator /usr/local/bin/calculator
USER 65534:65534
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/calculator"]
