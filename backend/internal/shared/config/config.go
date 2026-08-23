package config

import (
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port              string
	DBHost            string
	DBPort            string
	DBUser            string
	DBPassword        string
	DBName            string
	DBSSLMode         string
	JWTSecret         string
	JWTRefreshSecret  string
	AllowedOrigins    []string
	SeedOwnerPassword string
	GinMode           string
}

func LoadConfig() *Config {
	// Attempt to load .env file if it exists, ignore error in prod/docker environments
	_ = godotenv.Load()

	port := getEnv("PORT", "8080")
	dbHost := getEnv("DB_HOST", "localhost")
	dbPort := getEnv("DB_PORT", "5432")
	dbUser := getEnv("DB_USER", "postgres")
	dbPassword := getEnv("DB_PASSWORD", "laundry_secret_password_123")
	dbName := getEnv("DB_NAME", "laundry_db")
	dbSSLMode := getEnv("DB_SSLMODE", "disable")

	jwtSecret := getEnv("JWT_SECRET", "laundry_jwt_access_secret_key_change_me_in_prod_12345")
	jwtRefreshSecret := getEnv("JWT_REFRESH_SECRET", "laundry_jwt_refresh_secret_key_change_me_in_prod_12345")

	originsStr := getEnv("ALLOWED_ORIGINS", "http://localhost,http://localhost:3000")
	allowedOrigins := strings.Split(originsStr, ",")

	seedOwnerPassword := getEnv("SEED_OWNER_PASSWORD", "owner_password_secure_998")
	ginMode := getEnv("GIN_MODE", "debug")

	if jwtSecret == "laundry_jwt_access_secret_key_change_me_in_prod_12345" && ginMode == "release" {
		log.Println("WARNING: Using default JWT secret in release mode!")
	}

	return &Config{
		Port:              port,
		DBHost:            dbHost,
		DBPort:            dbPort,
		DBUser:            dbUser,
		DBPassword:        dbPassword,
		DBName:            dbName,
		DBSSLMode:         dbSSLMode,
		JWTSecret:         jwtSecret,
		JWTRefreshSecret:  jwtRefreshSecret,
		AllowedOrigins:    allowedOrigins,
		SeedOwnerPassword: seedOwnerPassword,
		GinMode:           ginMode,
	}
}

func getEnv(key, defaultVal string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultVal
}
