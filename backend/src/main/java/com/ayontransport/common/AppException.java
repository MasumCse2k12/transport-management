package com.ayontransport.common;

import org.springframework.http.HttpStatus;

/**
 * Sealed exception hierarchy — switches over it are exhaustive with no default branch.
 */
public abstract sealed class AppException extends RuntimeException
        permits AppException.NotFound, AppException.Conflict, AppException.BadRequest, AppException.TooManyRequests {

    private AppException(String message) {
        super(message);
    }

    public HttpStatus status() {
        return switch (this) {
            case NotFound _ -> HttpStatus.NOT_FOUND;          // Java 22+ unnamed pattern variables
            case Conflict _ -> HttpStatus.CONFLICT;
            case BadRequest _ -> HttpStatus.BAD_REQUEST;
            case TooManyRequests _ -> HttpStatus.TOO_MANY_REQUESTS;
        };
    }

    public static final class NotFound extends AppException {
        public NotFound(String what, Object id) { super(what + " not found: " + id); }
    }

    public static final class Conflict extends AppException {
        public Conflict(String message) { super(message); }
    }

    public static final class BadRequest extends AppException {
        public BadRequest(String message) { super(message); }
    }

    public static final class TooManyRequests extends AppException {
        public TooManyRequests(String message) { super(message); }
    }
}
