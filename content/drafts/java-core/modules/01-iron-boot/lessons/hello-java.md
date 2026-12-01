---
id: hello-java
title: Hello, Java
skills: [java.syntax]
minutes: 10
summary: Your first Java program — a class, a main method, println, and why Java compiles before it runs.
---

Java programs are built from **classes**. Even the smallest program is a class with a `main` method — the place where the program starts. Before anything runs, the **compiler** checks the whole file; a typo or a wrong type stops the program before the first line executes.

```java run
public class Hello {
    public static void main(String[] args) {
        System.out.println("SYSTEM ONLINE");
        System.out.println(2 + 3);
        System.out.println("2 + 3");
    }
}
```

```output
?fill
```

:::breakdown
```java
public static void main(String[] args) {
```
- `public` — visible from outside the class, so the Java launcher can call it.
- `static` — belongs to the class itself; no object has to be created first.
- `void` — `main` returns nothing.
- `main` — the name the launcher looks for.
- `(String[] args)` — the command-line arguments, as an array of strings.
:::

Every statement ends with a semicolon, and blocks are wrapped in braces. `System.out.println` prints a value and a line break; `System.out.print` prints without the line break.

:::mistake
**The class name and the file name differ.** A `public class Hello` must live in `Hello.java`. CODE//ASCEND names mission files after their class for you — keep the two in sync when you rename.
:::

:::check
? What does `System.out.println("2" + 3);` print?
- 5
- [x] 23
- "2" + 3
- a compile error
> When one side of `+` is a `String`, Java joins text: `"2" + 3` is `"23"`.
:::
