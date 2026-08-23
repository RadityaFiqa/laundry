package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"laundry-app/backend/internal/shared/config"
)

func main() {
	if len(os.Args) < 2 {
		log.Fatal("Usage: go run cmd/migrate/main.go [up|down|status]")
	}

	command := os.Args[1]

	cfg := config.LoadConfig()

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=%s",
		cfg.DBUser,
		cfg.DBPassword,
		cfg.DBHost,
		cfg.DBPort,
		cfg.DBName,
		cfg.DBSSLMode,
	)

	db, err := sql.Open("pgx", connStr)
	if err != nil {
		log.Fatalf("failed to open standard sql connection: %v", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("failed to ping database: %v", err)
	}

	goose.SetDialect("postgres")

	var dir = "db/migrations"

	switch command {
	case "up":
		if err := goose.Up(db, dir); err != nil {
			log.Fatalf("goose up failed: %v", err)
		}
	case "down":
		if err := goose.Down(db, dir); err != nil {
			log.Fatalf("goose down failed: %v", err)
		}
	case "status":
		if err := goose.Status(db, dir); err != nil {
			log.Fatalf("goose status failed: %v", err)
		}
	default:
		log.Fatalf("Unknown migration command: %s. Use up, down, or status.", command)
	}
}
