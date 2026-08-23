package main

import (
	"context"
	"fmt"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
	"laundry-app/backend/internal/shared/config"
)

func main() {
	log.Println("Seeding: running database seeding...")

	cfg := config.LoadConfig()

	connStr := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=%s",
		cfg.DBUser,
		cfg.DBPassword,
		cfg.DBHost,
		cfg.DBPort,
		cfg.DBName,
		cfg.DBSSLMode,
	)

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, connStr)
	if err != nil {
		log.Fatalf("Seeding: failed to connect to database: %v", err)
	}
	defer pool.Close()

	// Seed Services
	services := []struct {
		Name     string
		Unit     string
		Price    float64
		Duration int
	}{
		{"Cuci Setrika Standard", "KG", 7000, 48},
		{"Cuci Setrika Kilat", "KG", 12000, 24},
		{"Setrika Saja", "KG", 5000, 24},
		{"Cuci Selimut Tebal", "PCS", 20000, 72},
		{"Cuci Selimut Tipis", "PCS", 15000, 72},
		{"Cuci Bed Cover", "PCS", 30000, 72},
		{"Cuci Boneka Besar", "PCS", 25000, 72},
	}

	for _, s := range services {
		var exists bool
		err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM laundry_services WHERE name = $1)", s.Name).Scan(&exists)
		if err != nil {
			log.Printf("Seeding: failed checking service %s: %v", s.Name, err)
			continue
		}

		if !exists {
			_, err = pool.Exec(ctx, `
				INSERT INTO laundry_services (name, unit, price, estimated_duration_hours, is_active, created_at, updated_at)
				VALUES ($1, $2, $3, $4, true, NOW(), NOW())
			`, s.Name, s.Unit, s.Price, s.Duration)
			if err != nil {
				log.Printf("Seeding: failed inserting service %s: %v", s.Name, err)
			} else {
				log.Printf("Seeding: service %s successfully seeded", s.Name)
			}
		}
	}

	// Seed Customers
	customers := []struct {
		Name    string
		Phone   string
		Address string
	}{
		{"Budi Santoso", "081234567890", "Jl. Mawar Merah No. 10, Jakarta Selatan"},
		{"Siti Aminah", "085678901234", "Perumahan Indah Blok C5 No. 12, Tangerang"},
		{"Joko Widodo", "082143658709", "Jl. Solo Raya No. 4, Karanganyar"},
		{"Sri Wahyuni", "087799887766", "Jl. Diponegoro Gang VIII No. 17, Depok"},
	}

	for _, c := range customers {
		var exists bool
		err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM customers WHERE phone = $1)", c.Phone).Scan(&exists)
		if err != nil {
			log.Printf("Seeding: failed checking customer %s: %v", c.Name, err)
			continue
		}

		if !exists {
			_, err = pool.Exec(ctx, `
				INSERT INTO customers (name, phone, address, created_at, updated_at)
				VALUES ($1, $2, $3, NOW(), NOW())
			`, c.Name, c.Phone, c.Address)
			if err != nil {
				log.Printf("Seeding: failed inserting customer %s: %v", c.Name, err)
			} else {
				log.Printf("Seeding: customer %s successfully seeded", c.Name)
			}
		}
	}

	log.Println("Seeding: database seeding completed successfully")
}
