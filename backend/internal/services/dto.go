package services

type ServiceRequest struct {
	Name                   string  `json:"name" binding:"required,max=100"`
	Unit                   string  `json:"unit" binding:"required,oneof=KG PCS"`
	Price                  float64 `json:"price" binding:"required,gt=0"`
	EstimatedDurationHours int32   `json:"estimated_duration_hours" binding:"required,gt=0"`
	IsActive               *bool   `json:"is_active" binding:"required"`
}

type ServiceResponse struct {
	ID                     string  `json:"id"`
	Name                   string  `json:"name"`
	Unit                   string  `json:"unit"`
	Price                  float64 `json:"price"`
	EstimatedDurationHours int32   `json:"estimated_duration_hours"`
	IsActive               bool    `json:"is_active"`
	CreatedAt              string  `json:"created_at"`
	UpdatedAt              string  `json:"updated_at"`
}

type ServiceQuery struct {
	Page      int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit     int    `form:"limit,default=10" binding:"omitempty,min=1,max=100"`
	Search    string `form:"search"`
	SortBy    string `form:"sort_by,default=created_at"`
	SortOrder string `form:"sort_order,default=desc"`
	All       bool   `form:"all"` // If true, include inactive services (for Owner manage screen)
}

type PaginatedResponse struct {
	Items      []ServiceResponse `json:"items"`
	TotalItems int64             `json:"total_items"`
	TotalPages int               `json:"total_pages"`
	Page       int               `json:"page"`
	Limit      int               `json:"limit"`
}
