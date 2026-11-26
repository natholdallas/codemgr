import org.gradle.api.tasks.compile.JavaCompile

buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:9.3.1")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.10")
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

// javac reports `-source 8`/`-target 8` as obsolete from every module — the app
// and the tauri plugin crates alike. AGP's suppressSourceTargetDeprecation
// property only hides AGP's own warning, and the crate modules' build files live
// in the cargo registry, so apply javac's own switch across the whole build.
subprojects {
    tasks.withType<JavaCompile>().configureEach {
        options.compilerArgs.add("-Xlint:-options")
    }
}

tasks.register("clean").configure {
    delete("build")
}

