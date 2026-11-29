package io.github.samska.sandbox.cart.api;

import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import io.github.samska.sandbox.cart.InvalidCartException;
import io.github.samska.sandbox.cart.application.CartItemNotFoundException;
import io.github.samska.sandbox.cart.application.OutOfStockException;
import io.github.samska.sandbox.discount.application.DiscountRejectedException;
import io.github.samska.sandbox.cart.application.UnknownVariantException;
import io.github.samska.sandbox.cart.application.VariantRequiredException;
import io.github.samska.sandbox.cart.application.ProductUnavailableException;

@RestControllerAdvice(assignableTypes = CartController.class)
public class CartApiExceptionHandler {

    @ExceptionHandler({
            InvalidCartException.class,
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class
    })
    public ResponseEntity<Void> handleBadRequest() {
        return ResponseEntity.badRequest().build();
    }

    @ExceptionHandler({ProductUnavailableException.class, CartItemNotFoundException.class})
    public ResponseEntity<Void> handleNotFound() {
        return ResponseEntity.notFound().build();
    }

    @ExceptionHandler(VariantRequiredException.class)
    public ResponseEntity<CartErrorResponse> handleVariantRequired() {
        return ResponseEntity.badRequest().body(new CartErrorResponse("variant-required"));
    }

    @ExceptionHandler(UnknownVariantException.class)
    public ResponseEntity<CartErrorResponse> handleUnknownVariant() {
        return ResponseEntity.badRequest().body(new CartErrorResponse("unknown-variant"));
    }

    @ExceptionHandler(DiscountRejectedException.class)
    public ResponseEntity<CartErrorResponse> handleDiscountRejected(DiscountRejectedException exception) {
        return ResponseEntity.badRequest().body(new CartErrorResponse(exception.reason().code()));
    }

    @ExceptionHandler(OutOfStockException.class)
    public ResponseEntity<CartStockResponse> handleOutOfStock(OutOfStockException exception) {
        return ResponseEntity.status(409).body(new CartStockResponse("out-of-stock", exception.available()));
    }

    @ExceptionHandler({DataAccessResourceFailureException.class, TransactionException.class})
    public ResponseEntity<CartErrorResponse> handleUnavailable() {
        return ResponseEntity.status(503).body(CartErrorResponse.storeUnavailable());
    }
}
