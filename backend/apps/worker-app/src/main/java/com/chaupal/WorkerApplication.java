package com.chaupal;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Entry point of the {@code worker-app} deployable. It lives in the root package so component
 * scanning and Spring Modulith see every bounded context on the classpath (ADR-0003).
 */
@SpringBootApplication
public class WorkerApplication {

  public static void main(String[] args) {
    SpringApplication.run(WorkerApplication.class, args);
  }
}
