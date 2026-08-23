package payments

type CreatePaymentRequest struct {
	Amount        float64 `json:"amount" binding:"required,gt=0"`
	PaymentMethod string  `json:"payment_method" binding:"required,oneof=CASH TRANSFER QRIS"`
	ReferenceNo   string  `json:"reference_number"`
	Notes         string  `json:"notes"`
}

type PaymentResponse struct {
	ID            string  `json:"id"`
	OrderID       string  `json:"order_id"`
	InvoiceNumber string  `json:"invoice_number,omitempty"`
	CustomerName  string  `json:"customer_name,omitempty"`
	Amount        float64 `json:"amount"`
	PaymentMethod string  `json:"payment_method"`
	PaidAt        string  `json:"paid_at"`
	ReceivedBy    string  `json:"received_by"`
	ReceiverName  string  `json:"receiver_name,omitempty"`
	ReferenceNo   string  `json:"reference_number,omitempty"`
	Notes         string  `json:"notes,omitempty"`
	CreatedAt     string  `json:"created_at"`
}

type PaymentQuery struct {
	Page  int `form:"page,default=1" binding:"omitempty,min=1"`
	Limit int `form:"limit,default=10" binding:"omitempty,min=1,max=100"`
}

type PaginatedResponse struct {
	Items      []PaymentResponse `json:"items"`
	TotalItems int64             `json:"total_items"`
	TotalPages int               `json:"total_pages"`
	Page       int               `json:"page"`
	Limit      int               `json:"limit"`
}
