package com.chaupal.identity.web;

import com.chaupal.identity.token.AuthService;
import com.chaupal.identity.token.InvalidRefreshTokenException;
import com.chaupal.identity.token.TokenPair;
import com.chaupal.platform.runtime.ConditionalOnDeploymentRole;
import com.chaupal.platform.runtime.DeploymentRole;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Sign-in endpoints (FR-01). Google and phone OTP sign-in join in Milestone 2. */
@RestController
@RequestMapping("/api/v1/auth")
@ConditionalOnDeploymentRole(DeploymentRole.API)
class AuthController {

  private final AuthService authService;

  AuthController(AuthService authService) {
    this.authService = authService;
  }

  /** Play without signing up: creates an anonymous guest account. */
  @PostMapping("/guest")
  @ResponseStatus(HttpStatus.CREATED)
  TokenPair guest() {
    return authService.signInAsGuest();
  }

  @PostMapping("/refresh")
  TokenPair refresh(@Valid @RequestBody RefreshRequest request) {
    return authService.refresh(request.refreshToken());
  }

  @ExceptionHandler(InvalidRefreshTokenException.class)
  ProblemDetail invalidRefreshToken(InvalidRefreshTokenException e) {
    ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.UNAUTHORIZED);
    problem.setTitle("Invalid refresh token");
    problem.setDetail(e.getMessage());
    return problem;
  }

  /** Request body of {@code POST /api/v1/auth/refresh}. */
  record RefreshRequest(@NotBlank @Size(max = 128) String refreshToken) {}
}
