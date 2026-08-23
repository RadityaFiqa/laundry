package reports

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/response"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) GetDashboardStats(c *gin.Context) {
	res, err := h.service.GetDashboardStats(c.Request.Context())
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Statistik dashboard berhasil diambil", res)
}

func (h *Handler) GetDailyReport(c *gin.Context) {
	var q ReportQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		response.BadRequest(c, "Parameter query tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	res, err := h.service.GetDailyReport(c.Request.Context(), q)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Laporan harian berhasil diambil", res)
}

func (h *Handler) GetMonthlyReport(c *gin.Context) {
	var q ReportQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		response.BadRequest(c, "Parameter query tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	res, err := h.service.GetMonthlyReport(c.Request.Context(), q)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Laporan bulanan berhasil diambil", res)
}
