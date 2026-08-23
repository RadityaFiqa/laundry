package response

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type SuccessResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
}

type ErrorResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Errors  interface{} `json:"errors,omitempty"`
}

func JSON(c *gin.Context, statusCode int, success bool, message string, dataOrErrors interface{}) {
	if success {
		c.JSON(statusCode, SuccessResponse{
			Success: true,
			Message: message,
			Data:    dataOrErrors,
		})
	} else {
		c.JSON(statusCode, ErrorResponse{
			Success: false,
			Message: message,
			Errors:  dataOrErrors,
		})
	}
}

func Ok(c *gin.Context, message string, data interface{}) {
	JSON(c, http.StatusOK, true, message, data)
}

func Created(c *gin.Context, message string, data interface{}) {
	JSON(c, http.StatusCreated, true, message, data)
}

func BadRequest(c *gin.Context, message string, errors interface{}) {
	JSON(c, http.StatusBadRequest, false, message, errors)
}

func Unauthorized(c *gin.Context, message string) {
	JSON(c, http.StatusUnauthorized, false, message, nil)
}

func Forbidden(c *gin.Context, message string) {
	JSON(c, http.StatusForbidden, false, message, nil)
}

func NotFound(c *gin.Context, message string) {
	JSON(c, http.StatusNotFound, false, message, nil)
}

func InternalServerError(c *gin.Context, message string) {
	JSON(c, http.StatusInternalServerError, false, message, nil)
}
