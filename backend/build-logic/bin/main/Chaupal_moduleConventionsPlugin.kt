/**
 * Precompiled [chaupal.module-conventions.gradle.kts][Chaupal_module_conventions_gradle] script plugin.
 *
 * @see Chaupal_module_conventions_gradle
 */
public
class Chaupal_moduleConventionsPlugin : org.gradle.api.Plugin<org.gradle.api.Project> {
    override fun apply(target: org.gradle.api.Project) {
        try {
            Class
                .forName("Chaupal_module_conventions_gradle")
                .getDeclaredConstructor(org.gradle.api.Project::class.java, org.gradle.api.Project::class.java)
                .newInstance(target, target)
        } catch (e: java.lang.reflect.InvocationTargetException) {
            throw e.targetException
        }
    }
}
