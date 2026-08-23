package expenses

type ExpenseRequest struct {
	Category    string  `json:"category" binding:"required,max=100"`
	Description string  `json:"description" binding:"required"`
	Amount      float64 `json:"amount" binding:"required,gt=0"`
	ExpenseDate string  `json:"expense_date" binding:"required"` // YYYY-MM-DD format
}

type ExpenseResponse struct {
	ID          string  `json:"id"`
	Category    string  `json:"category"`
	Description string  `json:"description"`
	Amount      float64 `json:"amount"`
	ExpenseDate string  `json:"expense_date"`
	CreatedBy   string  `json:"created_by"`
	CreatorName string  `json:"creator_name,omitempty"`
	CreatedAt   string  `json:"created_at"`
	UpdatedAt   string  `json:"updated_at"`
}

type ExpenseQuery struct {
	Page      int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit     int    `form:"limit,default=10" binding:"omitempty,min=1,max=100"`
	Search    string `form:"search"`
	SortBy    string `form:"sort_by,default=expense_date"`
	SortOrder string `form:"sort_order,default=desc"`
}

type PaginatedResponse struct {
	Items      []ExpenseResponse `json:"items"`
	TotalItems int64             `json:"total_items"`
	TotalPages int               `json:"total_pages"`
	Page       int               `json:"page"`
	Limit      int               `json:"limit"`
}
