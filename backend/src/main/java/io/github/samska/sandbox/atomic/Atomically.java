package io.github.samska.sandbox.atomic;

import java.util.function.Supplier;

/**
 * Runs several store operations as one unit: all of them commit, or none does. The PostgreSQL profile uses a
 * database transaction; the in-memory profile has nothing to roll back and simply runs the work.
 */
public interface Atomically {

    <T> T run(Supplier<T> work);
}
