package auth

import "laundry-app/backend/db/sqlc"

// Alias sqlc.User to User for cleaner modular structure
type User = sqlc.User
const (
	RoleOwner   = "OWNER"
	RoleCashier = "CASHIER"
)
