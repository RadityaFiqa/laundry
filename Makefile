.PHONY: dev up down logs migrate-up migrate-down sqlc seed test lint

dev:
	@echo "Starting development environment..."
	@powershell -Command "Start-Process cmd -ArgumentList '/k cd backend && set DB_HOST=localhost && set DB_PORT=5432 && set DB_USER=postgres && set DB_PASSWORD=laundry_secret_password_123 && set DB_NAME=laundry_db && set JWT_SECRET=laundry_jwt_access_secret_key_change_me_in_prod_12345 && set JWT_REFRESH_SECRET=laundry_jwt_refresh_secret_key_change_me_in_prod_12345 && set SEED_OWNER_PASSWORD=owner_password_secure_998 && go run cmd/api/main.go'"
	@powershell -Command "Start-Process cmd -ArgumentList '/k cd frontend && npm run dev'"

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

migrate-up:
	cd backend && go run cmd/migrate/main.go up

migrate-down:
	cd backend && go run cmd/migrate/main.go down

sqlc:
	cd backend && sqlc generate

seed:
	cd backend && go run cmd/seed/main.go

test:
	cd backend && go test -v ./...

lint:
	cd backend && go fmt ./... && go vet ./...
