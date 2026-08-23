package reports

import (
	"context"
	"errors"
	"time"

	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	GetDashboardStats(ctx context.Context) (DashboardResponse, error)
	GetDailyReport(ctx context.Context, q ReportQuery) ([]DailyReportResponse, error)
	GetMonthlyReport(ctx context.Context, q ReportQuery) ([]MonthlyReportResponse, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{repo: repo}
}

func (s *service) GetDashboardStats(ctx context.Context) (DashboardResponse, error) {
	stats, err := s.repo.GetDashboardStats(ctx)
	if err != nil {
		return DashboardResponse{}, errors.New("gagal memuat data statistik dashboard")
	}

	return DashboardResponse{
		OrdersToday:      stats.OrdersToday,
		OrdersInProgress: stats.OrdersInProgress,
		OrdersReady:      stats.OrdersReady,
		CompletedToday:   stats.CompletedToday,
		RevenueToday:     database.FromPGNumeric(stats.RevenueToday),
		TotalReceivable:  database.FromPGNumeric(stats.TotalReceivable),
	}, nil
}

func (s *service) GetDailyReport(ctx context.Context, q ReportQuery) ([]DailyReportResponse, error) {
	var start, end time.Time
	var err error

	if q.StartDate != "" {
		start, err = time.Parse("2006-01-02", q.StartDate)
		if err != nil {
			return nil, errors.New("format tanggal mulai tidak valid (gunakan YYYY-MM-DD)")
		}
	} else {
		// Default to last 30 days
		start = time.Now().AddDate(0, 0, -30)
	}

	if q.EndDate != "" {
		end, err = time.Parse("2006-01-02", q.EndDate)
		if err != nil {
			return nil, errors.New("format tanggal akhir tidak valid (gunakan YYYY-MM-DD)")
		}
	} else {
		// Default to today
		end = time.Now()
	}

	// Set start to beginning of day and end to end of day
	start = time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, time.Local)
	end = time.Date(end.Year(), end.Month(), end.Day(), 23, 59, 59, 999999999, time.Local)

	rows, err := s.repo.GetDailyReport(ctx, start, end)
	if err != nil {
		return nil, errors.New("gagal memuat laporan harian")
	}

	var res []DailyReportResponse
	for _, row := range rows {
		sales := database.FromPGNumeric(row.TotalSales)
		payments := database.FromPGNumeric(row.TotalPayments)
		expenses := database.FromPGNumeric(row.TotalExpenses)

		res = append(res, DailyReportResponse{
			ReportDate:    database.FromPGDate(row.ReportDate).Format("2006-01-02"),
			TotalOrders:   row.TotalOrders,
			TotalSales:    sales,
			TotalPayments: payments,
			TotalExpenses: expenses,
			NetProfit:     payments - expenses, // Cash basis net profit: Payments - Expenses
		})
	}

	return res, nil
}

func (s *service) GetMonthlyReport(ctx context.Context, q ReportQuery) ([]MonthlyReportResponse, error) {
	var start, end time.Time
	var err error

	if q.StartDate != "" {
		start, err = time.Parse("2006-01-02", q.StartDate)
		if err != nil {
			return nil, errors.New("format tanggal mulai tidak valid (gunakan YYYY-MM-DD)")
		}
	} else {
		// Default to last 12 months
		start = time.Now().AddDate(-1, 0, 0)
	}

	if q.EndDate != "" {
		end, err = time.Parse("2006-01-02", q.EndDate)
		if err != nil {
			return nil, errors.New("format tanggal akhir tidak valid (gunakan YYYY-MM-DD)")
		}
	} else {
		// Default to today
		end = time.Now()
	}

	start = time.Date(start.Year(), start.Month(), 1, 0, 0, 0, 0, time.Local)
	end = time.Date(end.Year(), end.Month(), end.Day(), 23, 59, 59, 999999999, time.Local)

	rows, err := s.repo.GetMonthlyReport(ctx, start, end)
	if err != nil {
		return nil, errors.New("gagal memuat laporan bulanan")
	}

	var res []MonthlyReportResponse
	for _, row := range rows {
		sales := database.FromPGNumeric(row.TotalSales)
		payments := database.FromPGNumeric(row.TotalPayments)
		expenses := database.FromPGNumeric(row.TotalExpenses)

		res = append(res, MonthlyReportResponse{
			ReportMonth:   database.FromPGDate(row.ReportMonth).Format("2006-01"),
			TotalOrders:   row.TotalOrders,
			TotalSales:    sales,
			TotalPayments: payments,
			TotalExpenses: expenses,
			NetProfit:     payments - expenses, // Cash basis net profit: Payments - Expenses
		})
	}

	return res, nil
}
