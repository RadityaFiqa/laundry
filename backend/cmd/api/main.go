package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"golang.org/x/crypto/bcrypt"

	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/auth"
	"laundry-app/backend/internal/customers"
	"laundry-app/backend/internal/expenses"
	"laundry-app/backend/internal/orders"
	"laundry-app/backend/internal/payments"
	"laundry-app/backend/internal/reports"
	"laundry-app/backend/internal/services"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/database"
	"laundry-app/backend/internal/shared/middleware"
	"laundry-app/backend/internal/users"
)

func main() {
	// 1. Load Configurations
	cfg := config.LoadConfig()

	// Set gin mode
	gin.SetMode(cfg.GinMode)

	// 2. Database Migrations via goose
	runMigrations(cfg)

	// 3. Connect DB Pool for Go Application
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Failed to initialize database connection pool: %v", err)
	}
	defer db.Close()

	// 4. Seed OWNER Account if not exists
	seedOwnerUser(context.Background(), db.Pool, cfg.SeedOwnerPassword)

	// 5. Initialize SQLC Queries and TxManager
	queries := sqlc.New(db.Pool)
	txMgr := database.NewTxManager(db, queries)

	// 6. Setup Monolith Modules
	// Auth
	authRepo := auth.NewRepository(queries)
	authSrv := auth.NewService(authRepo, cfg)
	authHandler := auth.NewHandler(authSrv, cfg)

	// Users (Cashiers)
	usersRepo := users.NewRepository(queries, db)
	usersSrv := users.NewService(usersRepo)
	usersHandler := users.NewHandler(usersSrv)

	// Customers
	custRepo := customers.NewRepository(queries, db)
	custSrv := customers.NewService(custRepo)
	custHandler := customers.NewHandler(custSrv)

	// Laundry Services
	srvRepo := services.NewRepository(queries, db)
	srvSrv := services.NewService(srvRepo)
	srvHandler := services.NewHandler(srvSrv)

	// Orders
	ordersRepo := orders.NewRepository(queries, db, txMgr)
	ordersSrv := orders.NewService(ordersRepo, custRepo, srvRepo)
	ordersHandler := orders.NewHandler(ordersSrv)

	// Payments
	paymentsRepo := payments.NewRepository(queries, db, txMgr)
	paymentsSrv := payments.NewService(paymentsRepo, ordersRepo)
	paymentsHandler := payments.NewHandler(paymentsSrv)

	// Expenses
	expensesRepo := expenses.NewRepository(queries, db)
	expensesSrv := expenses.NewService(expensesRepo)
	expensesHandler := expenses.NewHandler(expensesSrv)

	// Reports
	reportsRepo := reports.NewRepository(queries, db)
	reportsSrv := reports.NewService(reportsRepo)
	reportsHandler := reports.NewHandler(reportsSrv)

	// 7. Setup Router & Middleware
	router := gin.New()
	router.Use(middleware.RequestID())
	router.Use(middleware.LoggerMiddleware())
	router.Use(middleware.Recovery())
	router.Use(middleware.CORS(cfg))

	// Health check route (used by Docker Compose)
	router.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "healthy", "time": time.Now().Format(time.RFC3339)})
	})

	apiGroup := router.Group("/api/v1")
	{
		apiGroup.GET("/health", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{"status": "healthy", "time": time.Now().Format(time.RFC3339)})
		})
		auth.RegisterRoutes(apiGroup, authHandler, cfg)
		users.RegisterRoutes(apiGroup, usersHandler, cfg)
		customers.RegisterRoutes(apiGroup, custHandler, cfg)
		services.RegisterRoutes(apiGroup, srvHandler, cfg)
		orders.RegisterRoutes(apiGroup, ordersHandler, cfg)
		payments.RegisterRoutes(apiGroup, paymentsHandler, cfg)
		expenses.RegisterRoutes(apiGroup, expensesHandler, cfg)
		reports.RegisterRoutes(apiGroup, reportsHandler, cfg)
	}

	// 8. Start HTTP Server
	serverAddr := fmt.Sprintf(":%s", cfg.Port)
	srv := &http.Server{
		Addr:    serverAddr,
		Handler: router,
	}

	// Run server in background
	go func() {
		log.Printf("Server is starting on %s...", serverAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("Failed to run HTTP server: %v", err)
		}
	}()

	// 9. Graceful Shutdown Handler
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down server gracefully...")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	log.Println("Server exiting successfully")
}

func runMigrations(cfg *config.Config) {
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
		log.Fatalf("Migrations: failed to connect standard sql driver: %v", err)
	}
	defer db.Close()

	// Verify standard connection
	if err := db.Ping(); err != nil {
		log.Fatalf("Migrations: failed standard DB ping check: %v", err)
	}

	goose.SetDialect("postgres")

	log.Println("Migrations: running goose database schema up...")
	if err := goose.Up(db, "db/migrations"); err != nil {
		log.Fatalf("Migrations: database up execution failed: %v", err)
	}
	log.Println("Migrations: database schema successfully migrated")
}

func seedOwnerUser(ctx context.Context, pool *pgxpool.Pool, defaultPassword string) {
	var exists bool
	err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE email = $1)", "owner@laundry.local").Scan(&exists)
	if err != nil {
		log.Printf("Seeding: failed to check owner account: %v", err)
		return
	}

	if exists {
		log.Println("Seeding: owner user 'owner@laundry.local' already seeded")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(defaultPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Printf("Seeding: failed to hash password: %v", err)
		return
	}

	_, err = pool.Exec(ctx, `
		INSERT INTO users (name, email, password_hash, role, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, true, NOW(), NOW())
	`, "Owner Laundry", "owner@laundry.local", string(hashedPassword), "OWNER")
	if err != nil {
		log.Printf("Seeding: failed to insert owner user: %v", err)
		return
	}

	log.Println("Seeding: OWNER user successfully seeded with 'owner@laundry.local'")
}
