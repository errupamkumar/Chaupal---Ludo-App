package com.chaupal.telemetry.web;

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
 * Per-address limits and a body-size cap on the public diagnostics endpoints, so they cannot be
 * used to fill the database or the network (OWASP ASVS: limit unauthenticated resource use).
 */
class ClientDiagnosticsLimitFilter extends OncePerRequestFilter {

  static final String PING_PATH = "/api/v1/ping";
  static final String CRASH_PATH = "/api/v1/crash-reports";
  static final long MAX_BODY_BYTES = 64 * 1024;

  private final WindowLimiter<String> crashes;
  private final WindowLimiter<String> pings;

  ClientDiagnosticsLimitFilter(int crashBatchesPerHour, int pingsPerMinute, Clock clock) {
    this.crashes = new WindowLimiter<>(crashBatchesPerHour, Duration.ofHours(1), clock);
    this.pings = new WindowLimiter<>(pingsPerMinute, Duration.ofMinutes(1), clock);
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    String path = request.getRequestURI();
    return !(PING_PATH.equals(path) || CRASH_PATH.equals(path));
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    boolean crash = CRASH_PATH.equals(request.getRequestURI());
    if (crash && request.getContentLengthLong() > MAX_BODY_BYTES) {
      reject(response, HttpStatus.CONTENT_TOO_LARGE, "Too large");
      return;
    }
    WindowLimiter<String> limiter = crash ? crashes : pings;
    if (!limiter.tryAcquire(request.getRemoteAddr())) {
      response.setHeader("Retry-After", crash ? "3600" : "60");
      reject(response, HttpStatus.TOO_MANY_REQUESTS, "Too many requests");
      return;
    }
    chain.doFilter(request, response);
  }

  private static void reject(HttpServletResponse response, HttpStatus status, String title)
      throws IOException {
    response.setStatus(status.value());
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.getWriter().write("{\"title\":\"" + title + "\",\"status\":" + status.value() + "}");
  }
}
