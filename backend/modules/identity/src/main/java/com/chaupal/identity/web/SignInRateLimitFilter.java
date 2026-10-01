package com.chaupal.identity.web;

import com.chaupal.platform.ratelimit.WindowLimiter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-IP limits on the unauthenticated sign-in endpoints, so one script cannot mint unlimited guest
 * accounts or hammer refresh (review finding C2). Behind a proxy the client address comes from
 * {@code server.forward-headers-strategy}; cluster-wide limits at the ingress follow (F-04).
 */
class SignInRateLimitFilter extends OncePerRequestFilter {

  static final String GUEST_PATH = "/api/v1/auth/guest";
  static final String REFRESH_PATH = "/api/v1/auth/refresh";

  private final WindowLimiter<String> guest;
  private final WindowLimiter<String> refresh;

  SignInRateLimitFilter(int guestPerMinute, int refreshPerMinute, Clock clock) {
    this.guest = new WindowLimiter<>(guestPerMinute, Duration.ofMinutes(1), clock);
    this.refresh = new WindowLimiter<>(refreshPerMinute, Duration.ofMinutes(1), clock);
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    String path = request.getRequestURI();
    return !(GUEST_PATH.equals(path) || REFRESH_PATH.equals(path));
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    WindowLimiter<String> limiter = GUEST_PATH.equals(request.getRequestURI()) ? guest : refresh;
    if (!limiter.tryAcquire(request.getRemoteAddr())) {
      response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
      response.setHeader("Retry-After", "60");
      response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
      response
          .getWriter()
          .write("{\"title\":\"Too many requests\",\"status\":429,\"detail\":\"Try again later\"}");
      return;
    }
    chain.doFilter(request, response);
  }
}
