---
id: cs50p-functions-and-variables
slug: cs50p-functions-and-variables
title: Functions and variables in Python
lang: en
summary: Three moments from CS50P’s introductory lecture, with short examples to try as you watch.
layout: video
video:
  youtubeId: JP7ITIXGpHk
---

These sample notes accompany [CS50P Lecture 0](https://cs50.harvard.edu/python/weeks/0/). Use the timestamps to jump between three ways of working with a value that a function returns.

<!-- video: 16:54 -->
## Give an input a name

Read an assignment from right to left. In `city = input("City: ")`, Python first asks for text. The name `city` then refers to the returned string, so later lines can use it without prompting again.

```python
city = input("City: ")
print(f"Next stop: {city}")
```

<!-- video: 48:36 -->
## Keep the cleaned value

Calling `strip()` produces a string with whitespace removed from its ends. Assign that result to a variable if another line needs it.

```python
raw = "  Kazan  "
city = raw.strip()
```

Try printing `repr(raw)` and `repr(city)` to see exactly which spaces changed.

<!-- video: 1:43:59 -->
## Return a value to the caller

A function can hand back a result for the caller to use in another calculation. Here the caller stores the squared value, then decides what to do with it.

```python
def square(number):
    return number * number

area = square(4)
print(f"Area: {area}")
```
