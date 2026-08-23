package database

import (
	"fmt"
	"math"
	"math/big"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// ToPGUUID converts uuid.UUID to pgtype.UUID
func ToPGUUID(u uuid.UUID) pgtype.UUID {
	return pgtype.UUID{Bytes: u, Valid: true}
}

// FromPGUUID converts pgtype.UUID to uuid.UUID
func FromPGUUID(u pgtype.UUID) uuid.UUID {
	if !u.Valid {
		return uuid.Nil
	}
	return uuid.UUID(u.Bytes)
}

// ToPGNumeric converts float64 to pgtype.Numeric
func ToPGNumeric(f float64) pgtype.Numeric {
	var num pgtype.Numeric
	// Scan string representation to avoid precision loss
	err := num.Scan(fmt.Sprintf("%.4f", f))
	if err != nil {
		num.Valid = false
	}
	return num
}

// FromPGNumeric converts pgtype.Numeric to float64
func FromPGNumeric(n pgtype.Numeric) float64 {
	if !n.Valid || n.Int == nil {
		return 0.0
	}

	f, _ := new(big.Float).SetInt(n.Int).Float64()
	if n.Exp != 0 {
		f = f * math.Pow(10, float64(n.Exp))
	}
	return f
}

// ToPGTimestamptz converts time.Time to pgtype.Timestamptz
func ToPGTimestamptz(t time.Time) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: t, Valid: true}
}

// FromPGTimestamptz converts pgtype.Timestamptz to time.Time
func FromPGTimestamptz(t pgtype.Timestamptz) time.Time {
	if !t.Valid {
		return time.Time{}
	}
	return t.Time
}

// ToPGDate converts time.Time to pgtype.Date
func ToPGDate(t time.Time) pgtype.Date {
	return pgtype.Date{Time: t, Valid: true}
}

// FromPGDate converts pgtype.Date to time.Time
func FromPGDate(d pgtype.Date) time.Time {
	if !d.Valid {
		return time.Time{}
	}
	return d.Time
}
