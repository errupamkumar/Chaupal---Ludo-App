package com.chaupal.architecture;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/** Verifies bounded-context boundaries: no cycles, only public module APIs used across modules. */
class ModuleStructureTest {

  static final ApplicationModules MODULES = ApplicationModules.of("com.chaupal");

  @Test
  void modulesRespectTheirBoundaries() {
    MODULES.verify();
  }

  @Test
  void writesModuleDocumentation() {
    new Documenter(MODULES).writeModulesAsPlantUml().writeIndividualModulesAsPlantUml();
  }
}
