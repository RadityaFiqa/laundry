package orders

type OrderItemInput struct {
	ServiceID string  `json:"service_id" binding:"required"`
	Quantity  float64 `json:"quantity" binding:"required,gt=0"`
}

type CreateOrderRequest struct {
	CustomerID          string           `json:"customer_id" binding:"required"`
	Discount            float64          `json:"discount" binding:"gte=0"`
	Notes               string           `json:"notes"`
	EstimatedFinishedAt string           `json:"estimated_finished_at" binding:"required"`
	Items               []OrderItemInput `json:"items" binding:"required,min=1"`
}

type UpdateOrderRequest struct {
	CustomerID          string  `json:"customer_id" binding:"required"`
	Discount            float64 `json:"discount" binding:"gte=0"`
	Notes               string  `json:"notes"`
	EstimatedFinishedAt string  `json:"estimated_finished_at" binding:"required"`
}

type UpdateOrderStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=RECEIVED WASHING DRYING IRONING READY_FOR_PICKUP COMPLETED CANCELLED"`
	Notes  string `json:"notes"`
}

type OrderItemResponse struct {
	ID          string  `json:"id"`
	ServiceID   string  `json:"service_id"`
	ServiceName string  `json:"service_name"`
	Unit        string  `json:"unit"`
	Quantity    float64 `json:"quantity"`
	UnitPrice   float64 `json:"unit_price"`
	Subtotal    float64 `json:"subtotal"`
}

type OrderStatusHistoryResponse struct {
	ID             string `json:"id"`
	PreviousStatus string `json:"previous_status"`
	NewStatus      string `json:"new_status"`
	ChangedBy      string `json:"changed_by"`
	ChangerName    string `json:"changer_name"`
	Notes          string `json:"notes"`
	CreatedAt      string `json:"created_at"`
}

type PaymentInfo struct {
	ID            string  `json:"id"`
	Amount        float64 `json:"amount"`
	PaymentMethod string  `json:"payment_method"`
	PaidAt        string  `json:"paid_at"`
	ReferenceNo   string  `json:"reference_number"`
	Notes         string  `json:"notes"`
}

type OrderResponse struct {
	ID                  string                       `json:"id"`
	InvoiceNumber       string                       `json:"invoice_number"`
	CustomerID          string                       `json:"customer_id"`
	CustomerName        string                       `json:"customer_name"`
	CustomerPhone       string                       `json:"customer_phone"`
	Status              string                       `json:"status"`
	ReceivedAt          string                       `json:"received_at"`
	EstimatedFinishedAt string                       `json:"estimated_finished_at"`
	FinishedAt          *string                      `json:"finished_at"`
	Subtotal            float64                      `json:"subtotal"`
	Discount            float64                      `json:"discount"`
	Total               float64                      `json:"total"`
	PaymentStatus       string                       `json:"payment_status"`
	Notes               string                       `json:"notes"`
	CreatedBy           string                       `json:"created_by"`
	CreatorName         string                       `json:"creator_name"`
	CreatedAt           string                       `json:"created_at"`
	UpdatedAt           string                       `json:"updated_at"`
	Items               []OrderItemResponse          `json:"items,omitempty"`
	Histories           []OrderStatusHistoryResponse `json:"histories,omitempty"`
	Payments            []PaymentInfo                `json:"payments,omitempty"`
}

type OrderQuery struct {
	Page          int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit         int    `form:"limit,default=10" binding:"omitempty,min=1,max=100"`
	Search        string `form:"search"`
	Status        string `form:"status"`
	PaymentStatus string `form:"payment_status"`
	SortBy        string `form:"sort_by,default=created_at"`
	SortOrder     string `form:"sort_order,default=desc"`
}

type PaginatedResponse struct {
	Items      []OrderResponse `json:"items"`
	TotalItems int64           `json:"total_items"`
	TotalPages int             `json:"total_pages"`
	Page       int             `json:"page"`
	Limit      int             `json:"limit"`
}
