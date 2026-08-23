package reports

type DashboardResponse struct {
	OrdersToday      int64   `json:"orders_today"`
	OrdersInProgress int64   `json:"orders_in_progress"`
	OrdersReady      int64   `json:"orders_ready"`
	CompletedToday   int64   `json:"completed_today"`
	RevenueToday     float64 `json:"revenue_today"`
	TotalReceivable  float64 `json:"total_receivable"`
}

type DailyReportResponse struct {
	ReportDate    string  `json:"report_date"`
	TotalOrders   int64   `json:"total_orders"`
	TotalSales    float64 `json:"total_sales"`
	TotalPayments float64 `json:"total_payments"`
	TotalExpenses float64 `json:"total_expenses"`
	NetProfit     float64 `json:"net_profit"`
}

type MonthlyReportResponse struct {
	ReportMonth   string  `json:"report_month"`
	TotalOrders   int64   `json:"total_orders"`
	TotalSales    float64 `json:"total_sales"`
	TotalPayments float64 `json:"total_payments"`
	TotalExpenses float64 `json:"total_expenses"`
	NetProfit     float64 `json:"net_profit"`
}

type ReportQuery struct {
	StartDate string `form:"start_date" binding:"omitempty"` // YYYY-MM-DD
	EndDate   string `form:"end_date" binding:"omitempty"`   // YYYY-MM-DD
}
