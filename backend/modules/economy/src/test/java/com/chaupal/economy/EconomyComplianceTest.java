package com.chaupal.economy;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;

import com.chaupal.identity.PlayerId;
import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Tag;

/**
 * Non-negotiable product rules 1–3 (build prompt §2, Online Gaming Act 2025) as architecture tests:
 * no operation moves value between two players, and nothing stakes, wagers or transfers currency.
 */
@AnalyzeClasses(
    packages = "com.chaupal.economy",
    importOptions = ImportOption.DoNotIncludeTests.class)
@Tag("CR-1")
@Tag("CR-2")
@Tag("CR-3")
class EconomyComplianceTest {

  private static final DescribedPredicate<JavaMethod> TAKES_TWO_PLAYERS =
      new DescribedPredicate<>("take two or more players") {
        @Override
        public boolean test(JavaMethod method) {
          long players =
              method.getRawParameterTypes().stream()
                  .map(JavaClass::getName)
                  .filter(PlayerId.class.getName()::equals)
                  .count();
          return players >= 2;
        }
      };

  @ArchTest
  static final ArchRule NO_PLAYER_TO_PLAYER_OPERATION =
      noMethods()
          .that(TAKES_TWO_PLAYERS)
          .should()
          .bePublic()
          .orShould()
          .bePackagePrivate()
          .because("currency is never transferred, sold or traded between players (CR-2)")
          // The expected state is that no such method exists at all.
          .allowEmptyShould(true);

  @ArchTest
  static final ArchRule NO_STAKES_WAGERS_OR_TRANSFERS =
      noMethods()
          .should()
          .haveNameMatching("(?i).*(transfer|stake|wager|bet|gift|withdraw|payout).*")
          .because("no paid entry, stake, prize payout or transfer exists (CR-1..CR-3)");
}
