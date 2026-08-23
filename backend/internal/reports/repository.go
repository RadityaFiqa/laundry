package reports

import (
	"context"
	"time"

	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	GetDashboardStats(ctx context.Context) (sqlc.GetDashboardStatsRow, error)
	GetDailyReport(ctx context.Context, start, end time.Time) ([]sqlc.GetDailyReportRow, error)
	GetMonthlyReport(ctx context.Context, start, end time.Time) ([]sqlc.GetMonthlyReportRow, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
}

func NewRepository(q *sqlc.Queries, db *database.DB) Repository {
	return &repository{queries: q, db: db}
}

func (r *repository) GetDashboardStats(ctx context.Context) (sqlc.GetDashboardStatsRow, error) {
	return r.queries.GetDashboardStats(ctx)
}

func (r *repository) GetDailyReport(ctx context.Context, start, end time.Time) ([]sqlc.GetDailyReportRow, error) {
	return r.queries.GetDailyReport(ctx, sqlc.GetDailyReportParams{
		StartDate: database.ToPGDate(start),
		EndDate:   database.ToPGDate(end),
	})
}

func (r *repository) GetMonthlyReport(ctx context.Context, start, end time.Time) ([]sqlc.GetMonthlyReportRow, error) {
	return r.queries.GetMonthlyReport(ctx, sqlc.GetMonthlyReportParams{
		StartDate: database.ToPGDate(start),
		EndDate:   database.ToPGDate(end),
	})
}
