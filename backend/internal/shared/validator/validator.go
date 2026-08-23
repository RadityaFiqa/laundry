package validator

import (
	"errors"
	"fmt"
	"strings"

	"github.com/go-playground/validator/v10"
)

var validate *validator.Validate

func init() {
	validate = validator.New()
}

func ValidateStruct(s interface{}) map[string]string {
	err := validate.Struct(s)
	if err == nil {
		return nil
	}

	errs := make(map[string]string)
	var invalidValidationError *validator.InvalidValidationError
	if errors.As(err, &invalidValidationError) {
		errs["_error"] = invalidValidationError.Error()
		return errs
	}

	for _, err := range err.(validator.ValidationErrors) {
		field := strings.ToLower(err.Field())
		tag := err.Tag()
		param := err.Param()

		switch tag {
		case "required":
			errs[field] = "Field ini wajib diisi"
		case "email":
			errs[field] = "Format email tidak valid"
		case "min":
			errs[field] = fmt.Sprintf("Minimal panjang/nilai adalah %s", param)
		case "max":
			errs[field] = fmt.Sprintf("Maksimal panjang/nilai adalah %s", param)
		case "oneof":
			errs[field] = fmt.Sprintf("Harus salah satu dari: %s", param)
		default:
			errs[field] = fmt.Sprintf("Format field tidak valid (%s)", tag)
		}
	}

	return errs
}
